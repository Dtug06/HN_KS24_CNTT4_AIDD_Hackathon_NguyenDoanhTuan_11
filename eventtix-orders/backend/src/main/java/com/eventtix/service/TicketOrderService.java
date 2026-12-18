package com.eventtix.service;

import com.eventtix.dto.CreateOrderRequest;
import com.eventtix.exception.ApiException;
import com.eventtix.model.Event;
import com.eventtix.model.OrderStatus;
import com.eventtix.model.TicketOrder;
import com.eventtix.model.TicketType;
import com.eventtix.repository.EventRepository;
import com.eventtix.repository.TicketOrderRepository;
import java.time.LocalDate;
import com.eventtix.model.TicketAddition;
import com.eventtix.repository.TicketAdditionRepository;
import java.time.temporal.ChronoUnit;
import java.time.format.DateTimeParseException;
import java.math.BigInteger;
import org.springframework.transaction.annotation.*;
import static org.springframework.http.HttpStatus.*;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
@Transactional(isolation = Isolation.READ_COMMITTED)
public class TicketOrderService {
  public static final int MAX_TICKETS_PER_ORDER = 6;
  private static final List<OrderStatus> HOLDING_STATUSES = List.of(OrderStatus.PENDING, OrderStatus.PAID);

  private final TicketOrderRepository orderRepository;
  private final EventRepository eventRepository;
  private final TicketAdditionRepository additions;
  private final String configuredToday;

  public TicketOrderService(
      TicketOrderRepository orderRepository,
      EventRepository eventRepository,
      TicketAdditionRepository additions,
      @Value("${eventtix.today:2026-12-19}") String configuredToday) {
    this.orderRepository = orderRepository;
    this.eventRepository = eventRepository;
    this.additions = additions;
    this.configuredToday = configuredToday;
  }

  public LocalDate getToday() {
    return LocalDate.parse(configuredToday);
  }

  private TicketType parseTicketType(String rawTicketType) {
    try {
      return TicketType.valueOf(rawTicketType);
    } catch (IllegalArgumentException | NullPointerException ex) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "ticketType must be STANDARD or VIP");
    }
  }

  public List<Event> listEvents() {
    return eventRepository.findAllByOrderByIdAsc();
  }

  private BigInteger positive(String raw, int fallback) {
    if (raw == null) return BigInteger.valueOf(fallback);
    if (!raw.matches("[0-9]+") || new BigInteger(raw).signum() == 0)
      throw new ApiException(BAD_REQUEST, "Expected a positive page or size");
    return new BigInteger(raw);
  }

  public Map<String, Object> listOrders(String status, String type, String rawPage, String rawSize) {
    BigInteger page = positive(rawPage, 1);
    BigInteger length = positive(rawSize, 10);
    if (length.compareTo(BigInteger.valueOf(50)) > 0)
      throw new ApiException(BAD_REQUEST, "size must be 1-50");
    int size = length.intValue();
    TicketType ticket = type == null ? null : parseTicketType(type);
    OrderStatus state;
    try {
      state = status == null || status.isEmpty() ? null : OrderStatus.valueOf(status);
    } catch (IllegalArgumentException e) {
      throw new ApiException(BAD_REQUEST, "Invalid status filter");
    }
    List<TicketOrder> matches = orderRepository.findAllByOrderByIdAsc().stream()
        .filter(o -> state == null || o.getStatus() == state)
        .filter(o -> ticket == null || o.getTicketType() == ticket).toList();
    int total = matches.size();
    long pages = (total + (long) size - 1) / size;
    int start = page.compareTo(BigInteger.valueOf(pages)) > 0 ? total : (page.intValue() - 1) * size;
    return Map.of("orders", matches.subList(start, start + Math.min(size, total - start)),
        "page", page, "size", size, "totalItems", total, "totalPages", pages);
  }

  private TicketOrder find(Long id) {
    return orderRepository.findById(id).orElseThrow(() -> new ApiException(NOT_FOUND, "Order not found"));
  }

  // All writers serialize on the same event. Read the current order only after acquiring the lock.
  private TicketOrder lockedOrder(Long id) {
    Long eventId = orderRepository.eventIdFor(id)
        .orElseThrow(() -> new ApiException(NOT_FOUND, "Order not found"));
    eventRepository.findLockedById(eventId).orElseThrow(() -> new ApiException(NOT_FOUND, "Event not found"));
    return find(id);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Map<String, Object> detail(Long id) {
    return Map.of("order", find(id), "history", additions.findByOrderIdOrderByIdAsc(id));
  }

  public TicketOrder cancel(Long id) {
    TicketOrder order = lockedOrder(id);
    Event event = order.getEvent();
    long days = ChronoUnit.DAYS.between(getToday(), event.getEventDate());
    if (order.getStatus() == OrderStatus.PAID && OrderRules.refundable(event.isRescheduled(), days)) {
      order.setRefundAmount(order.getFinalAmount());
    } else if (order.getStatus() != OrderStatus.PENDING || days < 3) {
      throw new ApiException(CONFLICT, "Cancellation requires a pending order at least 3 days ahead or an eligible refund");
    }
    order.setStatus(OrderStatus.CANCELLED);
    return order;
  }

  private TicketOrder pending(Long id) {
    TicketOrder order = lockedOrder(id);
    if (order.getStatus() != OrderStatus.PENDING)
      throw new ApiException(CONFLICT, "Order must be PENDING");
    return order;
  }

  public Map<String, Object> add(Long id, Integer count) {
    if (count == null || count < 1 || count > 6)
      throw new ApiException(BAD_REQUEST, "addedTickets must be 1-6");
    TicketOrder order = pending(id);
    Event event = order.getEvent();
    TicketType type = order.getTicketType();
    if (!event.getEventDate().isAfter(getToday()))
      throw new ApiException(CONFLICT, "Tickets can only be added before the event date");
    if (order.getAddCount() >= 2) throw new ApiException(CONFLICT, "Maximum two additions");
    if (countHeldTickets(event.getId(), type) + count > event.capacityFor(type))
      throw new ApiException(CONFLICT, "Not enough seats for this ticket type");
    int fee = OrderRules.fee(event.priceFor(type), count);
    order.setQuantity(order.getQuantity() + count);
    order.setAddCount(order.getAddCount() + 1);
    order.setAddedFee(Math.addExact(order.getAddedFee(), fee));
    additions.save(new TicketAddition(order, count, fee, getToday()));
    return Map.of("order", order, "fee", fee, "history", additions.findByOrderIdOrderByIdAsc(id));
  }

  public TicketOrder pay(Long id, String code) {
    TicketOrder order = pending(id);
    if (order.getEvent().getEventDate().isBefore(getToday()))
      throw new ApiException(CONFLICT, "Event has ended");
    if (code != null && code.isBlank()) code = null;
    if (code != null && (!"TIX10".equals(code) || order.getQuantity() < 2))
      throw new ApiException(BAD_REQUEST, "Only TIX10 for at least two tickets is valid");
    int subtotal = Math.addExact(order.getTicketAmount(), order.getAddedFee());
    int discount = code == null ? 0 : OrderRules.discount(subtotal);
    order.setDiscountCode(code);
    order.setDiscount(discount);
    order.setFinalAmount(subtotal - discount);
    order.setPaidDate(getToday());
    order.setStatus(OrderStatus.PAID);
    return order;
  }

  private LocalDate date(String raw) {
    if (raw != null && raw.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}") && !raw.startsWith("0000")) {
      try {
        return LocalDate.parse(raw);
      } catch (DateTimeParseException ignored) {
        // Same API error for impossible dates and malformed dates.
      }
    }
    throw new ApiException(BAD_REQUEST, "Both dates must be valid yyyy-MM-dd");
  }

  public Map<String, Object> report(String from, String to) {
    LocalDate start = date(from);
    LocalDate end = date(to);
    if (start.isAfter(end)) throw new ApiException(BAD_REQUEST, "from must not exceed to");
    List<TicketOrder> paid = orderRepository.findByStatusAndPaidDateBetween(OrderStatus.PAID, start, end);
    long codes = paid.stream().filter(o -> o.getDiscount() > 0).count();
    long revenue = paid.stream().mapToLong(TicketOrder::getFinalAmount).sum();
    return Map.of("paidOrders", paid.size(), "discountedOrders", codes, "revenue", revenue,
        "usagePercent", paid.isEmpty() ? 0 : Math.round(100.0 * codes / paid.size()));
  }

  /** Tickets held by PENDING and PAID orders of one event and one ticket type. */
  private long countHeldTickets(Long eventId, TicketType ticketType) {
    return orderRepository.findByEventIdAndTicketTypeAndStatusIn(eventId, ticketType, HOLDING_STATUSES).stream()
        .mapToLong(TicketOrder::getQuantity)
        .sum();
  }

  public TicketOrder createOrder(CreateOrderRequest request) {
    if (request == null || request.getCustomerName() == null || request.getCustomerName().isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "customerName is required");
    }
    if (request.getCustomerName().trim().length() > 100)
      throw new ApiException(BAD_REQUEST, "Customer name exceeds 100 characters");
    if (request.getEventId() == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "eventId is required");
    }
    TicketType ticketType = parseTicketType(request.getTicketType());
    Integer quantity = request.getQuantity();
    if (quantity == null || quantity < 1 || quantity > MAX_TICKETS_PER_ORDER) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "quantity must be a whole number from 1 to 6");
    }
    Event event = eventRepository.findLockedById(request.getEventId())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Event not found"));
    if (event.getEventDate().isBefore(getToday())) {
      throw new ApiException(HttpStatus.CONFLICT, "The event is already over");
    }
    if (countHeldTickets(event.getId(), ticketType) + quantity > event.capacityFor(ticketType)) {
      throw new ApiException(HttpStatus.CONFLICT, "Not enough " + ticketType + " seats left for this event");
    }

    TicketOrder order = new TicketOrder();
    order.setEvent(event);
    order.setCustomerName(request.getCustomerName().trim());
    order.setTicketType(ticketType);
    order.setQuantity(quantity);
    order.setTicketAmount(Math.multiplyExact(quantity, event.priceFor(ticketType)));
    order.setStatus(OrderStatus.PENDING);
    return orderRepository.save(order);
  }
}
