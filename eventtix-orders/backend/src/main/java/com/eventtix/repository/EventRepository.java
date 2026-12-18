package com.eventtix.repository;

import com.eventtix.model.Event;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;

public interface EventRepository extends JpaRepository<Event, Long> {
  List<Event> findAllByOrderByIdAsc();

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<Event> findLockedById(Long id);
}
