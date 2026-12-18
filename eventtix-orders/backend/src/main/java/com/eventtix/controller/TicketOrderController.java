package com.eventtix.controller;

import com.eventtix.dto.CreateOrderRequest;
import com.eventtix.model.TicketOrder;
import com.eventtix.service.TicketOrderService;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/orders")
public class TicketOrderController {
  private final TicketOrderService service;

  public TicketOrderController(TicketOrderService service) {
    this.service = service;
  }

  public record Addition(Integer addedTickets) {}
  public record Payment(String discountCode) {}

  @GetMapping
  public Map<String, Object> listOrders(@RequestParam(required=false) String status,
      @RequestParam(required=false) String ticketType, @RequestParam(required=false) String page,
      @RequestParam(required=false) String size) {
    return service.listOrders(status, ticketType, page, size);
  }

  @PostMapping
  public ResponseEntity<Map<String, TicketOrder>> createOrder(@RequestBody CreateOrderRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("order", service.createOrder(request)));
  }

  @GetMapping("/{id}")
  public Map<String, Object> detail(@PathVariable Long id) {
    return service.detail(id);
  }

  @PostMapping("/{id}/cancel")
  public Map<String, TicketOrder> cancel(@PathVariable Long id) {
    return Map.of("order", service.cancel(id));
  }

  @PostMapping("/{id}/add-tickets")
  public Map<String, Object> add(@PathVariable Long id, @RequestBody Addition request) {
    return service.add(id, request.addedTickets());
  }

  @PostMapping("/{id}/pay")
  public Map<String, TicketOrder> pay(@PathVariable Long id, @RequestBody(required=false) Payment request) {
    return Map.of("order", service.pay(id, request == null ? null : request.discountCode()));
  }

  @GetMapping("/report")
  public Map<String, Object> report(@RequestParam(required=false) String from,
      @RequestParam(required=false) String to) {
    return service.report(from, to);
  }
}
