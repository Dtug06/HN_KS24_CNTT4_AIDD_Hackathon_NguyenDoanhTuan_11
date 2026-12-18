package com.eventtix.service;

final class OrderRules {
  private OrderRules() {}

  static int fee(int price, int count) {
    long reducedPrice = (price * 85L + 50) / 100;
    return Math.toIntExact(Math.min(count, 2) * (long) price + Math.max(0, count - 2) * reducedPrice);
  }

  static int discount(int subtotal) {
    return (int) Math.min(150000, (subtotal + 5L) / 10);
  }

  static boolean refundable(boolean rescheduled, long daysLeft) {
    return rescheduled && daysLeft > 0;
  }
}
