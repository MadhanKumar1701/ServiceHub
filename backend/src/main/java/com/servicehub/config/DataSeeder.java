package com.servicehub.config;

import com.servicehub.entity.ServiceCategory;
import com.servicehub.entity.User;
import com.servicehub.enums.Role;
import com.servicehub.repository.ServiceCategoryRepository;
import com.servicehub.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Creates the default category list and, when configured through
 * ADMIN_EMAIL / ADMIN_PASSWORD, the first admin account.
 * Public admin registration is not possible anywhere in the API.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final ServiceCategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.email:}")
    private String adminEmail;

    @Value("${app.admin.password:}")
    private String adminPassword;

    @Override
    @Transactional
    public void run(String... args) {
        seedCategories();
        seedAdmin();
    }

    private void seedCategories() {
        if (categoryRepository.count() > 0) {
            return;
        }
        List<ServiceCategory> categories = List.of(
                new ServiceCategory("Cleaning", "Home, kitchen and deep cleaning services", "bi-stars"),
                new ServiceCategory("Electrical", "Wiring, fittings and electrical repairs", "bi-lightning-charge"),
                new ServiceCategory("Plumbing", "Leaks, taps, pipes and bathroom fittings", "bi-droplet"),
                new ServiceCategory("Carpentry", "Furniture repair, doors and woodwork", "bi-hammer"),
                new ServiceCategory("Painting", "Interior and exterior painting", "bi-brush"),
                new ServiceCategory("AC Repair", "AC servicing, gas refill and installation", "bi-snow"),
                new ServiceCategory("Appliance Repair", "Fridge, washing machine and oven repair", "bi-tools"),
                new ServiceCategory("Home Tutoring", "School and college subject tutors", "bi-book"),
                new ServiceCategory("Gardening", "Garden maintenance and landscaping", "bi-flower1"),
                new ServiceCategory("Pest Control", "Termite, mosquito and rodent control", "bi-bug"),
                new ServiceCategory("Beauty & Salon", "At-home beauty and grooming services", "bi-scissors"),
                new ServiceCategory("Packers & Movers", "Local shifting and packing help", "bi-box-seam")
        );
        categoryRepository.saveAll(categories);
        log.info("Seeded {} service categories", categories.size());
    }

    private void seedAdmin() {
        if (adminEmail == null || adminEmail.isBlank()
                || adminPassword == null || adminPassword.isBlank()) {
            log.info("No ADMIN_EMAIL / ADMIN_PASSWORD configured - skipping initial admin creation.");
            return;
        }
        String email = adminEmail.trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            return;
        }
        User admin = new User();
        admin.setFirstName("ServiceHub");
        admin.setLastName("Admin");
        admin.setEmail(email);
        admin.setPhone("9999999999");
        admin.setPassword(passwordEncoder.encode(adminPassword));
        admin.setRole(Role.ADMIN);
        admin.setCity("Chennai");
        admin.setState("Tamil Nadu");
        admin.setPincode("600001");
        admin.setActive(true);
        userRepository.save(admin);
        log.info("Created initial admin account {}", email);
    }
}
