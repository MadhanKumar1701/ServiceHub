package com.servicehub.support;

import com.servicehub.entity.*;
import com.servicehub.enums.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;

public final class TestFixtures {

    private TestFixtures() {
    }

    public static ServiceCategory category(Long id, String name) {
        ServiceCategory category = new ServiceCategory(name, name + " services", "bi-tools");
        category.setId(id);
        return category;
    }

    public static User user(Long id, String firstName, String email, Role role) {
        User user = new User();
        user.setId(id);
        user.setFirstName(firstName);
        user.setLastName("Kumar");
        user.setEmail(email);
        user.setPhone("9876543210");
        user.setPassword("$2a$10$abcdefghijklmnopqrstuv");
        user.setRole(role);
        user.setCity("Hosur");
        user.setState("Tamil Nadu");
        user.setPincode("635109");
        user.setActive(true);
        return user;
    }

    public static WorkerProfile worker(Long id, User user, ServiceCategory category) {
        WorkerProfile worker = new WorkerProfile();
        worker.setId(id);
        worker.setUser(user);
        worker.setPrimaryCategory(category);
        worker.setOccupation(category.getName());
        worker.setExperienceYears(3);
        worker.setHourlyRate(new BigDecimal("250.00"));
        worker.setDailyRate(new BigDecimal("1500.00"));
        worker.setAvailable(true);
        worker.setApproved(true);
        worker.setAverageRating(BigDecimal.ZERO);
        worker.setTotalReviews(0);
        return worker;
    }

    public static ServiceRequest request(Long id, User customer, ServiceCategory category) {
        ServiceRequest request = new ServiceRequest();
        request.setId(id);
        request.setCustomer(customer);
        request.setCategory(category);
        request.setTitle("Deep cleaning of 2BHK");
        request.setDescription("Please clean the kitchen, bathrooms and living room thoroughly.");
        request.setAddressLine("12, MG Road");
        request.setArea("Hosur town");
        request.setCity("Hosur");
        request.setPincode("635109");
        request.setPreferredDate(LocalDate.now().plusDays(2));
        request.setPreferredTime(LocalTime.of(10, 0));
        request.setDurationHours(3);
        request.setBudget(new BigDecimal("1500.00"));
        request.setUrgency(Urgency.NORMAL);
        request.setDistributionMode(DistributionMode.ALL_MATCHING);
        request.setStatus(RequestStatus.OPEN);
        return request;
    }

    public static Quotation quotation(Long id, ServiceRequest request, WorkerProfile worker,
                                      QuotationStatus status, String amount) {
        Quotation quotation = new Quotation();
        quotation.setId(id);
        quotation.setRequest(request);
        quotation.setWorker(worker);
        quotation.setAmount(new BigDecimal(amount));
        quotation.setPricingType(PricingType.FIXED);
        quotation.setEstimatedTotal(new BigDecimal(amount));
        quotation.setEstimatedHours(3);
        quotation.setAvailableDate(LocalDate.now().plusDays(2));
        quotation.setAvailableTime(LocalTime.of(10, 0));
        quotation.setValidUntil(LocalDate.now().plusDays(7));
        quotation.setStatus(status);
        return quotation;
    }

    public static Booking booking(Long id, ServiceRequest request, Quotation quotation,
                                  BookingStatus status) {
        Booking booking = new Booking();
        booking.setId(id);
        booking.setRequest(request);
        booking.setQuotation(quotation);
        booking.setCustomer(request.getCustomer());
        booking.setWorker(quotation.getWorker());
        booking.setScheduledDate(LocalDate.now().plusDays(2));
        booking.setScheduledTime(LocalTime.of(10, 0));
        booking.setAmount(quotation.getEstimatedTotal());
        booking.setStatus(status);
        return booking;
    }
}
