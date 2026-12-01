package com.servicehub.repository;

import com.servicehub.entity.WorkerServiceArea;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WorkerServiceAreaRepository extends JpaRepository<WorkerServiceArea, Long> {

    List<WorkerServiceArea> findByWorkerIdOrderByCityAsc(Long workerId);

    boolean existsByWorkerIdAndCityIgnoreCaseAndAreaIgnoreCaseAndPincode(
            Long workerId, String city, String area, String pincode);

    Optional<WorkerServiceArea> findFirstByWorkerIdAndCityIgnoreCaseAndAreaIgnoreCaseAndPincode(
            Long workerId, String city, String area, String pincode);

    void deleteByWorkerId(Long workerId);
}
