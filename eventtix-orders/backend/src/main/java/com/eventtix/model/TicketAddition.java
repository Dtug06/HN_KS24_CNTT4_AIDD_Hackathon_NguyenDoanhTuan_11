package com.eventtix.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "ticket_additions")
public class TicketAddition {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  @JsonIgnore
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "order_id", nullable = false)
  private TicketOrder order;
  @Column(nullable = false) private int oldQuantity;
  @Column(nullable = false) private int newQuantity;
  @Column(nullable = false) private int addedTickets;
  @Column(nullable = false) private int fee;
  @Column(nullable = false) private LocalDate createdAt;

  protected TicketAddition() {}

  public TicketAddition(TicketOrder order, int addedTickets, int fee, LocalDate today) {
    this.order = order;
    this.newQuantity = order.getQuantity();
    this.oldQuantity = newQuantity - addedTickets;
    this.addedTickets = addedTickets;
    this.fee = fee;
    this.createdAt = today;
  }

  public Long getId() { return id; }
  public int getOldQuantity() { return oldQuantity; }
  public int getNewQuantity() { return newQuantity; }
  public int getAddedTickets() { return addedTickets; }
  public int getFee() { return fee; }
  public LocalDate getCreatedAt() { return createdAt; }
}
