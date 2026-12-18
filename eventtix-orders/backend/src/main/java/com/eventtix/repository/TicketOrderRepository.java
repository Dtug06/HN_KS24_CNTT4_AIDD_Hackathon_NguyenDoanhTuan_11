package com.eventtix.repository;

import com.eventtix.model.*;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface TicketOrderRepository extends JpaRepository<TicketOrder, Long> {
  List<TicketOrder> findAllByOrderByIdAsc();
  List<TicketOrder> findByEventIdAndTicketTypeAndStatusIn(Long eventId, TicketType ticketType, List<OrderStatus> statuses);
  List<TicketOrder> findByStatusAndPaidDateBetween(OrderStatus status, LocalDate from, LocalDate to);

  @Query("select o.event.id from TicketOrder o where o.id = ?1")
  Optional<Long> eventIdFor(Long id);
}
