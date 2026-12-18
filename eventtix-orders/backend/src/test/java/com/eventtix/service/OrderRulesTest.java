package com.eventtix.service;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class OrderRulesTest {
  @ParameterizedTest
  @CsvSource({"1,500000", "2,1000000", "3,1425000", "4,1850000", "6,2700000"})
  void feePerAddition(int count, int expected) {
    assertEquals(expected, OrderRules.fee(500000, count));
  }

  @ParameterizedTest
  @CsvSource({"true,1,true", "true,0,false", "true,-1,false", "false,4,false"})
  void refundOnlyBeforeRescheduledEvent(boolean changed, long days, boolean expected) {
    assertEquals(expected, OrderRules.refundable(changed, days));
  }

  @ParameterizedTest
  @CsvSource({"800000,80000", "1500000,150000", "3000000,150000", "125,13"})
  void discount(int subtotal, int expected) {
    assertEquals(expected, OrderRules.discount(subtotal));
  }
}
