package com.servicehub.service;

import com.servicehub.exception.ApiException;
import com.servicehub.repository.RequestRecipientRepository;
import com.servicehub.repository.ServiceRequestRepository;
import com.servicehub.repository.WorkerProfileRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class FileStorageServiceTest {

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4};

    @TempDir
    Path tempDir;

    @Mock ServiceRequestRepository requestRepository;
    @Mock RequestRecipientRepository recipientRepository;
    @Mock WorkerProfileRepository workerProfileRepository;

    private FileStorageService service;
    private Path publicDir;
    private Path privateDir;

    @BeforeEach
    void setUp() throws Exception {
        publicDir = tempDir.resolve("public");
        privateDir = tempDir.resolve("private");
        service = new FileStorageService(publicDir.toString(), privateDir.toString(), 50, 5_242_880,
                requestRepository, recipientRepository, workerProfileRepository);
    }

    @Test
    @DisplayName("Stored filenames are server generated and scoped to the uploading user")
    void safeFilenamesAndOwnerDirectory() throws Exception {
        String url = service.storeImage(image("../../evil name.png"), 7L);

        assertTrue(url.matches("/uploads/u7/[0-9a-f\\-]{36}\\.png"), url);
        assertTrue(Files.isRegularFile(publicDir.resolve("u7").resolve(url.substring("/uploads/u7/".length()))));
        assertFalse(Files.exists(tempDir.resolve("evil name.png")));
    }

    @Test
    @DisplayName("Request images are stored outside the public directory")
    void requestImagesArePrivate() throws Exception {
        String url = service.storeImage(image("reference.png"), 9L, FileStorageService.PURPOSE_REQUEST);

        assertTrue(url.matches("/api/files/request-image/[0-9a-f\\-]{36}\\.png"), url);
        String filename = url.substring("/api/files/request-image/".length());
        assertTrue(Files.isRegularFile(privateDir.resolve("u9").resolve(filename)));
        assertFalse(Files.exists(publicDir.resolve("u9").resolve(filename)));
    }

    @Test
    @DisplayName("Spoofed content types and corrupt files are rejected")
    void invalidFilesRejected() throws Exception {
        MockMultipartFile html = new MockMultipartFile("file", "x.png", "image/png",
                "<html><script>alert(1)</script></html>".getBytes());
        ApiException ex = assertThrows(ApiException.class, () -> service.storeImage(html, 1L));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());

        MockMultipartFile pdf = new MockMultipartFile("file", "x.pdf", "application/pdf", PNG);
        ApiException wrongType = assertThrows(ApiException.class, () -> service.storeImage(pdf, 1L));
        assertEquals(HttpStatus.BAD_REQUEST, wrongType.getStatus());

        ApiException badPurpose = assertThrows(ApiException.class,
                () -> service.storeImage(image("x.png"), 1L, "unknown"));
        assertEquals(HttpStatus.BAD_REQUEST, badPurpose.getStatus());
    }

    @Test
    @DisplayName("The total file-count quota is enforced with 413")
    void fileCountQuotaEnforced() throws Exception {
        FileStorageService limited = new FileStorageService(publicDir.toString(), privateDir.toString(), 2, 5_242_880,
                requestRepository, recipientRepository, workerProfileRepository);

        limited.storeImage(image("a.png"), 1L);
        limited.storeImage(image("b.png"), 1L);

        ApiException ex = assertThrows(ApiException.class, () -> limited.storeImage(image("c.png"), 1L));
        assertEquals(HttpStatus.PAYLOAD_TOO_LARGE, ex.getStatus());
    }

    @Test
    @DisplayName("The total byte quota is enforced with 413")
    void byteQuotaEnforced() throws Exception {
        service.storeImage(image("a.png"), 1L);
        Files.createDirectories(privateDir.resolve("u1"));
        Files.write(privateDir.resolve("u1").resolve("existing.bin"), new byte[5 * 1024 * 1024]);

        ApiException ex = assertThrows(ApiException.class, () -> service.storeImage(image("b.png"), 1L));
        assertEquals(HttpStatus.PAYLOAD_TOO_LARGE, ex.getStatus());
    }

    private MockMultipartFile image(String name) {
        return new MockMultipartFile("file", name, "image/png", PNG);
    }
}
