package com.servicehub;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.servicehub.entity.User;
import com.servicehub.entity.WorkerProfile;
import com.servicehub.enums.Role;
import com.servicehub.repository.UserRepository;
import com.servicehub.repository.WorkerProfileRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MarketplaceFlowIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired WorkerProfileRepository workerProfileRepository;
    @Autowired PasswordEncoder passwordEncoder;

    private static final AtomicInteger PHONE_SEQUENCE = new AtomicInteger(100000000);

    @Test
    @DisplayName("Full marketplace flow: register, match, quote, accept, confirm, complete, review")
    void completeMarketplaceFlow() throws Exception {
        long cleaningId = categoryId("Cleaning");
        long electricalId = categoryId("Electrical");

        JsonNode madhan = registerCustomer("madhan@flow.test");
        String customerToken = madhan.get("token").asText();

        JsonNode shivam = registerWorker("shivam@flow.test", "Shivam", cleaningId, "FlowVille", "635199");
        JsonNode ravi = registerWorker("ravi@flow.test", "Ravi", cleaningId, "FlowVille", "635199");
        JsonNode electrician = registerWorker("electrician@flow.test", "Electrician", electricalId, "FlowVille", "635199");
        JsonNode chennaiCleaner = registerWorker("chennai@flow.test", "Chennai Cleaner", cleaningId, "Chennai", "600001");

        assertEquals("WORKER", shivam.get("user").get("role").asText());
        long shivamProfileId = shivam.get("user").get("workerProfileId").asLong();

        // 6-7. Customer creates a Cleaning request in Hosur, distributed to all matching workers
        JsonNode created = perform(post("/api/requests"), requestBody(cleaningId, "FlowVille", "635199"),
                customerToken, 201);
        long requestId = created.get("id").asLong();
        assertEquals("OPEN", created.get("status").asText());
        assertEquals(2, created.get("recipientCount").asInt());

        // 8-9. Only the two Hosur cleaners received it
        JsonNode recipients = perform(get("/api/requests/" + requestId + "/recipients"),
                null, customerToken, 200);
        assertEquals(2, recipients.size());
        List<String> recipientNames = recipients.findValuesAsString("fullName");
        assertTrue(recipientNames.contains("Shivam Kumar"));
        assertTrue(recipientNames.contains("Ravi Kumar"));
        assertFalse(recipientNames.contains("Electrician Kumar"));
        assertFalse(recipientNames.contains("Chennai Cleaner Kumar"));

        assertEquals(1, perform(get("/api/requests/inbox"), null,
                shivam.get("token").asText(), 200).size());
        assertEquals(0, perform(get("/api/requests/inbox"), null,
                electrician.get("token").asText(), 200).size());
        assertEquals(0, perform(get("/api/requests/inbox"), null,
                chennaiCleaner.get("token").asText(), 200).size());

        // Non-recipient worker cannot open the request
        perform(get("/api/requests/" + requestId), null, electrician.get("token").asText(), 403);

        // 10. Both eligible workers quote; duplicate quoting is rejected
        long shivamQuotation = submitQuotation(shivam.get("token").asText(), requestId, "1200.00");
        long raviQuotation = submitQuotation(ravi.get("token").asText(), requestId, "1350.00");
        perform(post("/api/quotations"), quotationBody(requestId, "1000.00"),
                shivam.get("token").asText(), 409);

        // 11. Customer sees both quotations
        JsonNode quotations = perform(get("/api/quotations/request/" + requestId),
                null, customerToken, 200);
        assertEquals(2, quotations.size());

        // 12-14. Accept one quotation: exactly one accepted, competitor closed, booking created
        JsonNode booking = perform(post("/api/quotations/" + shivamQuotation + "/accept"),
                null, customerToken, 200);
        long bookingId = booking.get("id").asLong();
        assertEquals("AWAITING_WORKER_CONFIRMATION", booking.get("status").asText());
        assertEquals("Shivam Kumar", booking.get("workerName").asText());

        quotations = perform(get("/api/quotations/request/" + requestId), null, customerToken, 200);
        long accepted = 0;
        long closed = 0;
        for (JsonNode q : quotations) {
            if ("ACCEPTED".equals(q.get("status").asText())) {
                accepted++;
                assertEquals(shivamQuotation, q.get("id").asLong());
            }
            if ("CLOSED".equals(q.get("status").asText())) {
                closed++;
                assertEquals(raviQuotation, q.get("id").asLong());
            }
        }
        assertEquals(1, accepted);
        assertEquals(1, closed);

        // 14b. A second acceptance is rejected - never two bookings
        perform(post("/api/quotations/" + raviQuotation + "/accept"), null, customerToken, 409);
        perform(post("/api/quotations/" + shivamQuotation + "/accept"), null, customerToken, 409);

        // 15. Selected worker sees the confirmation request
        JsonNode workerBookings = perform(get("/api/bookings/my"), null,
                shivam.get("token").asText(), 200);
        assertEquals(1, workerBookings.size());
        assertEquals(bookingId, workerBookings.get(0).get("id").asLong());

        // Another worker cannot confirm it
        perform(post("/api/bookings/" + bookingId + "/confirm"), null,
                ravi.get("token").asText(), 403);

        // 16-17. Confirm
        JsonNode confirmed = perform(post("/api/bookings/" + bookingId + "/confirm"), null,
                shivam.get("token").asText(), 200);
        assertEquals("CONFIRMED", confirmed.get("status").asText());
        // double confirm is rejected
        perform(post("/api/bookings/" + bookingId + "/confirm"), null,
                shivam.get("token").asText(), 409);

        // 18-19. Start and complete
        assertEquals("IN_PROGRESS", perform(post("/api/bookings/" + bookingId + "/start"),
                null, shivam.get("token").asText(), 200).get("status").asText());
        JsonNode completed = perform(post("/api/bookings/" + bookingId + "/complete"),
                null, shivam.get("token").asText(), 200);
        assertEquals("COMPLETED", completed.get("status").asText());

        JsonNode customerBookings = perform(get("/api/bookings/my"), null, customerToken, 200);
        assertEquals("COMPLETED", customerBookings.get(0).get("status").asText());

        // 20. Customer submits a review
        Map<String, Object> review = new LinkedHashMap<>();
        review.put("bookingId", bookingId);
        review.put("rating", 5);
        review.put("comment", "Excellent cleaning, very professional.");
        perform(post("/api/reviews"), review, customerToken, 201);

        // duplicate review rejected
        perform(post("/api/reviews"), review, customerToken, 409);

        // 21. Relationships and rating aggregated from the real review
        JsonNode worker = perform(get("/api/workers/id/" + shivamProfileId), null, null, 200);
        assertEquals(5.0, worker.get("averageRating").asDouble(), 0.001);
        assertEquals(1, worker.get("totalReviews").asInt());

        JsonNode reviews = perform(get("/api/reviews/worker/" + shivamProfileId), null, null, 200);
        assertEquals(1, reviews.size());
        assertEquals(5, reviews.get(0).get("rating").asInt());
        assertEquals("COMPLETED", perform(get("/api/requests/" + requestId), null,
                customerToken, 200).get("status").asText());

        // Notifications were stored and can be marked read
        long unread = perform(get("/api/notifications/unread-count"), null,
                shivam.get("token").asText(), 200).get("count").asLong();
        assertTrue(unread > 0);
        perform(put("/api/notifications/read-all"), null, shivam.get("token").asText(), 200);
        assertEquals(0, perform(get("/api/notifications/unread-count"), null,
                shivam.get("token").asText(), 200).get("count").asLong());
    }

    @Test
    @DisplayName("A SELECTED request reaches only the chosen worker")
    void selectedRequestReachesOnlyChosenWorker() throws Exception {
        long cleaningId = categoryId("Cleaning");
        JsonNode customer = registerCustomer("pickcustomer@flow.test");
        String customerToken = customer.get("token").asText();

        JsonNode chosen = registerWorker("chosen@flow.test", "Chosen", cleaningId,
                "PickVille", "600200");
        JsonNode other = registerWorker("notchosen@flow.test", "Notchosen", cleaningId,
                "PickVille", "600200");

        long chosenProfileId = chosen.get("user").get("workerProfileId").asLong();
        String chosenToken = chosen.get("token").asText();
        String otherToken = other.get("token").asText();

        Map<String, Object> selectedRequest = requestBody(cleaningId, "PickVille", "600200");
        selectedRequest.put("distributionMode", "SELECTED");
        selectedRequest.put("selectedWorkerIds", List.of(chosenProfileId));

        JsonNode created = perform(post("/api/requests"), selectedRequest, customerToken, 201);
        long requestId = created.get("id").asLong();
        assertEquals(1, created.get("recipientCount").asInt());

        JsonNode chosenInbox = perform(get("/api/requests/inbox"), null, chosenToken, 200);
        assertEquals(1, chosenInbox.size());
        assertEquals(requestId, chosenInbox.get(0).get("id").asLong());

        // The other matching worker neither sees nor can open or quote for the request.
        assertEquals(0, perform(get("/api/requests/inbox"), null, otherToken, 200).size());
        perform(get("/api/requests/" + requestId), null, otherToken, 403);
        perform(post("/api/quotations"), quotationBody(requestId, "1000.00"), otherToken, 403);

        // The chosen worker can quote normally.
        submitQuotation(chosenToken, requestId, "1000.00");
    }

    @Test
    @DisplayName("Workers who register later still see and can quote open matching requests")
    void lateMatchingWorkerReceivesOpenRequest() throws Exception {
        long cleaningId = categoryId("Cleaning");
        JsonNode customer = registerCustomer("latecustomer@flow.test");
        String customerToken = customer.get("token").asText();

        // No worker exists in LateVille yet, so the request starts with zero recipients.
        JsonNode created = perform(post("/api/requests"),
                requestBody(cleaningId, "LateVille", "600100"), customerToken, 201);
        long requestId = created.get("id").asLong();
        assertEquals(0, created.get("recipientCount").asInt());

        // The worker registers after the request was posted.
        JsonNode worker = registerWorker("lateworker@flow.test", "Late", cleaningId,
                "LateVille", "600100");
        String workerToken = worker.get("token").asText();
        long workerProfileId = worker.get("user").get("workerProfileId").asLong();

        // The live inbox includes the open request, and its detail is accessible.
        JsonNode inbox = perform(get("/api/requests/inbox"), null, workerToken, 200);
        assertTrue(inbox.size() >= 1);
        assertEquals(requestId, inbox.get(0).get("id").asLong());
        perform(get("/api/requests/" + requestId), null, workerToken, 200);

        // Quoting attaches the worker as a recipient for the customer.
        submitQuotation(workerToken, requestId, "950.00");
        JsonNode recipients = perform(get("/api/requests/" + requestId + "/recipients"),
                null, customerToken, 200);
        assertEquals(1, recipients.size());
        assertEquals("Late Kumar", recipients.get(0).get("fullName").asText());

        // Location-based suggestions expose the same matching worker publicly.
        JsonNode suggestions = perform(get("/api/workers/suggestions?city=LateVille&pincode=600100"),
                null, null, 200);
        assertTrue(suggestions.findValuesAsString("fullName").contains("Late Kumar"));
        assertEquals(workerProfileId, suggestions.get(0).get("workerProfileId").asLong());
    }

    @Test
    @DisplayName("Suspended workers are not exposed through the public profile endpoint")
    void suspendedWorkerProfileIsNotPublic() throws Exception {
        long cleaningId = categoryId("Cleaning");
        JsonNode worker = registerWorker("suspended@flow.test", "Suspended", cleaningId,
                "HiddenVille", "600300");
        long profileId = worker.get("user").get("workerProfileId").asLong();

        WorkerProfile profile = workerProfileRepository.findById(profileId).orElseThrow();
        profile.setApproved(false);
        workerProfileRepository.save(profile);

        perform(get("/api/workers/id/" + profileId), null, null, 404);
    }

    @Test
    @DisplayName("Non-image uploads and malformed request parameters are rejected cleanly")
    void uploadAndParameterValidation() throws Exception {
        JsonNode customer = registerCustomer("cleanerrors@flow.test");
        String token = customer.get("token").asText();

        perform(post("/api/categories"), Map.of(), token, 405);
        perform(get("/api/requests/not-a-number"), null, token, 400);
        perform(get("/api/bookings/not-a-number"), null, token, 400);

        MockMultipartFile fakeImage = new MockMultipartFile("file", "fake.png", "image/png",
                "<html><script>alert(1)</script></html>".getBytes());
        mockMvc.perform(multipart("/api/files/upload").file(fakeImage)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Request reference images need authentication and participant access")
    void requestImagesAreAccessControlled() throws Exception {
        long cleaningId = categoryId("Cleaning");
        JsonNode customer = registerCustomer("imageowner@flow.test");
        String ownerToken = customer.get("token").asText();
        JsonNode otherCustomer = registerCustomer("imageother@flow.test");
        String otherToken = otherCustomer.get("token").asText();

        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4};
        MockMultipartFile image = new MockMultipartFile("file", "reference.png", "image/png", png);
        MvcResult upload = mockMvc.perform(multipart("/api/files/upload")
                        .file(image).param("purpose", "request")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk()).andReturn();
        String url = objectMapper.readTree(upload.getResponse().getContentAsString())
                .get("url").asText();
        assertTrue(url.startsWith("/api/files/request-image/"), url);

        Map<String, Object> body = requestBody(cleaningId, "ImageVille", "600700");
        body.put("imageUrl", url);
        long requestId = perform(post("/api/requests"), body, ownerToken, 201).get("id").asLong();

        mockMvc.perform(get(url)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(url).header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isForbidden());

        JsonNode recipient = registerWorker("imagerecipient@flow.test", "Image", cleaningId,
                "ImageVille", "600700");
        String recipientToken = recipient.get("token").asText();
        assertEquals(requestId, perform(get("/api/requests/inbox"), null, recipientToken, 200)
                .get(0).get("id").asLong());
        mockMvc.perform(get(url).header("Authorization", "Bearer " + recipientToken))
                .andExpect(status().isOk())
                .andExpect(result -> assertEquals("image/png", result.getResponse().getContentType()));

        // A worker in another city was never a recipient and cannot read it.
        JsonNode outsider = registerWorker("imageoutsider@flow.test", "Outside", cleaningId,
                "OtherVille", "600701");
        mockMvc.perform(get(url).header("Authorization", "Bearer " + outsider.get("token").asText()))
                .andExpect(status().isForbidden());

        mockMvc.perform(get(url).header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/files/request-image/not-a-real-name.png")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("Duplicate phone number is rejected with a clear conflict message")
    void duplicatePhoneIsRejected() throws Exception {
        Map<String, Object> first = customerBody("phonefirst@flow.test");
        String phone = (String) first.get("phone");
        perform(post("/api/auth/register/customer"), first, null, 201);

        Map<String, Object> second = customerBody("phonesecond@flow.test");
        second.put("phone", phone);
        JsonNode conflict = perform(post("/api/auth/register/customer"), second, null, 409);
        assertTrue(conflict.get("message").asText().contains("Phone number"));
    }

    @Test
    @DisplayName("Public endpoints are open and protected endpoints require a valid JWT")
    void securityRules() throws Exception {
        perform(get("/api/categories"), null, null, 200);
        perform(get("/api/workers"), null, null, 200);
        perform(get("/api/bookings/my"), null, null, 401);
        perform(get("/api/requests/my"), null, null, 401);
        perform(get("/api/requests/my"), null, "not-a-real-token", 401);

        JsonNode customer = registerCustomer("security@flow.test");
        perform(post("/api/requests"), requestBody(categoryId("Cleaning"), "Hosur", "635109"),
                customer.get("token").asText(), 201);

        // A worker cannot create customer requests
        JsonNode worker = registerWorker("nocustomer@flow.test", "Worker", categoryId("Cleaning"), "Hosur", "635109");
        perform(post("/api/requests"), requestBody(categoryId("Cleaning"), "Hosur", "635109"),
                worker.get("token").asText(), 403);
    }

    @Test
    @DisplayName("Invalid login, duplicate email and validation errors are handled")
    void authenticationAndValidationErrors() throws Exception {
        registerCustomer("duplicate@flow.test");

        JsonNode duplicate = perform(post("/api/auth/register/customer"), customerBody("duplicate@flow.test"),
                null, 409);
        assertTrue(duplicate.get("message").asText().contains("Email already exists"));

        Map<String, Object> login = new LinkedHashMap<>();
        login.put("email", "duplicate@flow.test");
        login.put("password", "Wrong@1234");
        perform(post("/api/auth/login"), login, null, 401);

        Map<String, Object> emptyRequest = new LinkedHashMap<>();
        JsonNode customer = registerCustomer("validation@flow.test");
        JsonNode error = perform(post("/api/requests"), emptyRequest, customer.get("token").asText(), 400);
        assertTrue(error.has("fieldErrors"));

        // Invalid PIN code rejected by Bean Validation
        Map<String, Object> badSignup = customerBody("badpin@flow.test");
        badSignup.put("pincode", "12");
        perform(post("/api/auth/register/customer"), badSignup, null, 400);
    }

    @Test
    @DisplayName("Admin APIs are restricted to ADMIN accounts")
    void adminAccessProtected() throws Exception {
        JsonNode customer = registerCustomer("notadmin@flow.test");
        perform(get("/api/admin/dashboard"), null, customer.get("token").asText(), 403);

        String adminToken = createAdmin("admin@flow.test");
        JsonNode dashboard = perform(get("/api/admin/dashboard"), null, adminToken, 200);
        assertTrue(dashboard.has("totalRequests"));
        assertTrue(dashboard.get("totalWorkers").asLong() >= 0);

        perform(get("/api/admin/customers"), null, adminToken, 200);
        perform(get("/api/admin/workers"), null, adminToken, 200);
    }

    @Test
    @DisplayName("New workers are pending: hidden, no inbox, cannot quote until an admin approves")
    void workerApprovalWorkflow() throws Exception {
        long cleaningId = categoryId("Cleaning");
        String customerToken = registerCustomer("approvalcustomer@flow.test").get("token").asText();

        JsonNode worker = registerWorker("pendingworker@flow.test", "Pending", cleaningId,
                "ApproveVille", "600400", false);
        long profileId = worker.get("user").get("workerProfileId").asLong();
        String workerToken = worker.get("token").asText();
        assertFalse(worker.get("user").get("workerApproved").asBoolean(),
                "registration must not grant approval");

        Map<String, Object> loginBody = new LinkedHashMap<>();
        loginBody.put("email", "pendingworker@flow.test");
        loginBody.put("password", "Pass@1234");
        JsonNode loginResponse = perform(post("/api/auth/login"), loginBody, null, 200);
        assertFalse(loginResponse.get("user").get("workerApproved").asBoolean());
        assertEquals(3600, loginResponse.get("expiresInSeconds").asInt(),
                "default JWT lifetime is one hour");

        perform(get("/api/workers/id/" + profileId), null, null, 404);
        JsonNode suggestions = perform(
                get("/api/workers/suggestions?city=ApproveVille&pincode=600400"), null, null, 200);
        assertFalse(suggestions.findValuesAsString("fullName").contains("Pending Kumar"));

        long requestId = perform(post("/api/requests"),
                requestBody(cleaningId, "ApproveVille", "600400"), customerToken, 201).get("id").asLong();
        assertEquals(0, perform(get("/api/requests/inbox"), null, workerToken, 200).size(),
                "a pending worker has no marketplace inbox");
        JsonNode denied = perform(post("/api/quotations"), quotationBody(requestId, "900.00"),
                workerToken, 403);
        assertTrue(denied.get("message").asText().contains("approval"));

        String adminToken = createAdmin("approvals@flow.test");
        JsonNode approved = perform(put("/api/admin/workers/" + profileId + "/approval?approved=true"),
                null, adminToken, 200);
        assertTrue(approved.get("approved").asBoolean());
        perform(get("/api/workers/id/" + profileId), null, null, 200);
        assertEquals(1, perform(get("/api/requests/inbox"), null, workerToken, 200).size());
        submitQuotation(workerToken, requestId, "900.00");

        JsonNode suspended = perform(put("/api/admin/workers/" + profileId + "/approval?approved=false"),
                null, adminToken, 200);
        assertFalse(suspended.get("approved").asBoolean());
        perform(get("/api/workers/id/" + profileId), null, null, 404);
        assertEquals(0, perform(get("/api/requests/inbox"), null, workerToken, 200).size());
    }

    @Test
    @DisplayName("Public worker APIs and worker-visible requests never expose customer contact data")
    void contactDetailsArePrivate() throws Exception {
        long cleaningId = categoryId("Cleaning");
        JsonNode customer = registerCustomer("privatecustomer@flow.test");
        String customerToken = customer.get("token").asText();

        JsonNode worker = registerWorker("privacy@flow.test", "Privacy", cleaningId,
                "PrivateVille", "600500");
        long profileId = worker.get("user").get("workerProfileId").asLong();
        String workerToken = worker.get("token").asText();

        JsonNode search = perform(get("/api/workers/search?q=Privacy"), null, null, 200);
        assertEquals(1, search.size());
        assertFalse(search.get(0).has("email"));
        assertFalse(search.get(0).has("phone"));

        JsonNode detail = perform(get("/api/workers/id/" + profileId), null, null, 200);
        assertFalse(detail.has("email"));
        assertFalse(detail.has("phone"));

        Map<String, Object> body = requestBody(cleaningId, "PrivateVille", "600500");
        body.put("imageUrl", "/uploads/u1/reference.png");
        long requestId = perform(post("/api/requests"), body, customerToken, 201).get("id").asLong();

        JsonNode customerView = perform(get("/api/requests/" + requestId), null, customerToken, 200);
        assertEquals(customer.get("user").get("phone").asText(), customerView.get("customerPhone").asText());
        assertEquals("12, MG Road", customerView.get("addressLine").asText());
        assertEquals("/uploads/u1/reference.png", customerView.get("imageUrl").asText());

        JsonNode workerView = perform(get("/api/requests/" + requestId), null, workerToken, 200);
        assertTrue(workerView.get("customerPhone").isNull());
        assertTrue(workerView.get("addressLine").isNull());
        assertTrue(workerView.get("area").isNull());
        assertTrue(workerView.get("imageUrl").isNull());
        assertEquals("PrivateVille", workerView.get("city").asText());

        perform(get("/api/reviews/worker/" + profileId), null, null, 200);
    }

    // ---------------------------------------------------------------- helpers

    private long categoryId(String name) throws Exception {
        JsonNode categories = perform(get("/api/categories"), null, null, 200);
        for (JsonNode category : categories) {
            if (name.equals(category.get("name").asText())) {
                return category.get("id").asLong();
            }
        }
        fail("Category not found: " + name);
        return -1;
    }

    private JsonNode registerCustomer(String email) throws Exception {
        return perform(post("/api/auth/register/customer"), customerBody(email), null, 201);
    }

    private JsonNode registerWorker(String email, String firstName, long categoryId,
                                    String city, String pincode) throws Exception {
        // New profiles await admin approval; most scenarios need an approved
        // worker, so the fixture performs the same state change an admin does.
        return registerWorker(email, firstName, categoryId, city, pincode, true);
    }

    private JsonNode registerWorker(String email, String firstName, long categoryId,
                                    String city, String pincode, boolean approve) throws Exception {
        JsonNode registered = perform(post("/api/auth/register/worker"),
                workerBody(email, firstName, categoryId, city, pincode), null, 201);
        if (approve) {
            approveWorker(registered.get("user").get("workerProfileId").asLong());
        }
        return registered;
    }

    private void approveWorker(long workerProfileId) {
        WorkerProfile profile = workerProfileRepository.findById(workerProfileId).orElseThrow();
        profile.setApproved(true);
        profile.setAvailable(true);
        workerProfileRepository.save(profile);
    }

    private String createAdmin(String email) throws Exception {
        User admin = new User();
        admin.setFirstName("ServiceHub");
        admin.setLastName("Admin");
        admin.setEmail(email);
        admin.setPhone(nextPhone());
        admin.setPassword(passwordEncoder.encode("Admin@12345"));
        admin.setRole(Role.ADMIN);
        admin.setCity("Chennai");
        admin.setState("Tamil Nadu");
        admin.setPincode("600001");
        admin.setActive(true);
        userRepository.save(admin);
        return login(email, "Admin@12345");
    }

    private long submitQuotation(String token, long requestId, String amount) throws Exception {
        JsonNode result = perform(post("/api/quotations"), quotationBody(requestId, amount), token, 201);
        return result.get("id").asLong();
    }

    private String login(String email, String password) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("email", email);
        body.put("password", password);
        return perform(post("/api/auth/login"), body, null, 200).get("token").asText();
    }

    private Map<String, Object> customerBody(String email) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("firstName", "Madhan");
        body.put("lastName", "Kumar");
        body.put("email", email);
        body.put("phone", nextPhone());
        body.put("password", "Pass@1234");
        body.put("confirmPassword", "Pass@1234");
        body.put("addressLine", "12, MG Road");
        body.put("area", "Town");
        body.put("town", "Hosur");
        body.put("city", "Hosur");
        body.put("state", "Tamil Nadu");
        body.put("pincode", "635109");
        return body;
    }

    private Map<String, Object> workerBody(String email, String firstName, long categoryId,
                                           String city, String pincode) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("firstName", firstName);
        body.put("lastName", "Kumar");
        body.put("email", email);
        body.put("phone", nextPhone());
        body.put("password", "Pass@1234");
        body.put("confirmPassword", "Pass@1234");
        body.put("addressLine", "5, Lake Road");
        body.put("area", "Town");
        body.put("town", city);
        body.put("city", city);
        body.put("state", "Tamil Nadu");
        body.put("pincode", pincode);
        body.put("categoryId", categoryId);
        body.put("occupation", categoryId == 2 ? "Electrician" : "Cleaner");
        body.put("skills", "Deep cleaning, kitchen cleaning");
        body.put("experienceYears", 3);
        body.put("description", "Experienced local professional");
        body.put("hourlyRate", 250);
        body.put("dailyRate", 1500);
        body.put("workingDays", "Mon,Tue,Wed,Thu,Fri,Sat");
        body.put("languages", "Tamil,English");
        body.put("availableFrom", "08:00");
        body.put("availableTo", "18:00");
        body.put("serviceAreas", List.of(new LinkedHashMap<>(Map.of(
                "city", city, "area", "Town", "pincode", pincode))));
        return body;
    }

    private Map<String, Object> requestBody(long categoryId, String city, String pincode) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("categoryId", categoryId);
        body.put("title", "Deep cleaning of 2BHK");
        body.put("description", "Please clean the kitchen, bathrooms and living room thoroughly.");
        body.put("addressLine", "12, MG Road");
        body.put("area", "Town");
        body.put("city", city);
        body.put("pincode", pincode);
        body.put("preferredDate", LocalDate.now().plusDays(3).toString());
        body.put("preferredTime", "10:00:00");
        body.put("durationHours", 3);
        body.put("budget", 1500);
        body.put("urgency", "NORMAL");
        body.put("distributionMode", "ALL_MATCHING");
        body.put("selectedWorkerIds", List.of());
        return body;
    }

    private Map<String, Object> quotationBody(long requestId, String amount) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("requestId", requestId);
        body.put("amount", amount);
        body.put("pricingType", "FIXED");
        body.put("estimatedTotal", amount);
        body.put("estimatedHours", 3);
        body.put("availableDate", LocalDate.now().plusDays(3).toString());
        body.put("availableTime", "10:00:00");
        body.put("notes", "Bringing my own cleaning supplies");
        body.put("validUntil", LocalDate.now().plusDays(7).toString());
        return body;
    }

    private String nextPhone() {
        return "9" + String.format("%09d", PHONE_SEQUENCE.incrementAndGet());
    }

    private JsonNode perform(MockHttpServletRequestBuilder builder, Object body,
                             String token, int expectedStatus) throws Exception {
        if (body != null) {
            builder.contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body));
        }
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }
        MvcResult result = mockMvc.perform(builder).andReturn();
        String content = result.getResponse().getContentAsString();
        assertEquals(expectedStatus, result.getResponse().getStatus(),
                "Expected HTTP " + expectedStatus + " but got " + result.getResponse().getStatus() + ": " + content);
        return objectMapper.readTree(content.isBlank() ? "{}" : content);
    }

    private JsonNode json(MvcResult result) throws Exception {
        String content = result.getResponse().getContentAsString();
        return objectMapper.readTree(content.isBlank() ? "{}" : content);
    }
}
