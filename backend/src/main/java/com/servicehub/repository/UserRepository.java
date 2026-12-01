package com.servicehub.repository;

import com.servicehub.entity.User;
import com.servicehub.enums.Role;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByPhone(String phone);

    boolean existsByPhoneAndIdNot(String phone, Long id);

    List<User> findAllByRoleOrderByCreatedAtDesc(Role role);

    long countByRole(Role role);
}
