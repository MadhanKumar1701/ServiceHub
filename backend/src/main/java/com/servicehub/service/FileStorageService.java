package com.servicehub.service;

import com.servicehub.entity.ServiceRequest;
import com.servicehub.entity.User;
import com.servicehub.entity.WorkerProfile;
import com.servicehub.enums.DistributionMode;
import com.servicehub.enums.RequestStatus;
import com.servicehub.enums.Role;
import com.servicehub.exception.ApiException;
import com.servicehub.repository.RequestRecipientRepository;
import com.servicehub.repository.ServiceRequestRepository;
import com.servicehub.repository.WorkerProfileRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Stores validated images and serves private request images through an
 * ownership check.
 *
 * <p>Profile photos live under the publicly served upload directory because
 * they appear on public worker profiles. Customer request reference images are
 * written to a separate directory that is <strong>not</strong> mapped as a
 * static resource; they can only be read through
 * {@code GET /api/files/request-image/{name}}, which authenticates the caller
 * and checks that they own the request, are an admin, or are a worker the
 * request was sent to.
 *
 * <p>Other defences: content type is not trusted (file signature must match
 * JPEG/PNG/GIF/WebP), stored names are server-generated UUIDs, uploads are
 * scoped per user, and a total file-count/byte quota bounds disk use.
 */
@Service
public class FileStorageService {

    public static final String PURPOSE_PROFILE = "profile";
    public static final String PURPOSE_REQUEST = "request";

    private static final long MAX_BYTES = 5 * 1024 * 1024;
    private static final Pattern SAFE_NAME =
            Pattern.compile("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\\.(jpg|png|gif|webp)$");

    private final Path root;
    private final Path privateRoot;
    private final int maxFiles;
    private final long maxTotalBytes;
    private final ServiceRequestRepository requestRepository;
    private final RequestRecipientRepository recipientRepository;
    private final WorkerProfileRepository workerProfileRepository;

    public FileStorageService(@Value("${app.uploads.dir}") String uploadDir,
                              @Value("${app.uploads.private-dir:uploads-private}") String privateUploadDir,
                              @Value("${app.uploads.max-files:500}") int maxFiles,
                              @Value("${app.uploads.max-total-bytes:52428800}") long maxTotalBytes,
                              ServiceRequestRepository requestRepository,
                              RequestRecipientRepository recipientRepository,
                              WorkerProfileRepository workerProfileRepository)
            throws IOException {
        this.root = Paths.get(uploadDir).toAbsolutePath().normalize();
        this.privateRoot = Paths.get(privateUploadDir).toAbsolutePath().normalize();
        this.maxFiles = Math.max(1, maxFiles);
        this.maxTotalBytes = Math.max(MAX_BYTES, maxTotalBytes);
        this.requestRepository = requestRepository;
        this.recipientRepository = recipientRepository;
        this.workerProfileRepository = workerProfileRepository;
        Files.createDirectories(root);
        Files.createDirectories(privateRoot);
    }

    /** Public profile photo: stored under the static upload directory. */
    public String storeImage(MultipartFile file, Long userId) {
        return store(file, userId, PURPOSE_PROFILE);
    }

    /**
     * @param purpose {@link #PURPOSE_PROFILE} for public profile photos or
     *                {@link #PURPOSE_REQUEST} for private request images.
     */
    public String storeImage(MultipartFile file, Long userId, String purpose) {
        if (!PURPOSE_PROFILE.equals(purpose) && !PURPOSE_REQUEST.equals(purpose)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown upload purpose.");
        }
        return store(file, userId, purpose);
    }

    private String store(MultipartFile file, Long userId, String purpose) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Select an image to upload.");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Image must be smaller than 5 MB.");
        }
        String contentType = file.getContentType();
        if (contentType == null || !contentType.toLowerCase(Locale.ROOT).startsWith("image/")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only image files are allowed.");
        }

        String extension = detectImageExtension(file);
        if (extension == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Only real JPEG, PNG, GIF or WebP images are allowed.");
        }
        enforceQuota(file.getSize());

        boolean isPrivate = PURPOSE_REQUEST.equals(purpose);
        Path base = isPrivate ? privateRoot : root;
        String ownerDirectory = "u" + (userId == null ? 0 : userId);
        Path directory = base.resolve(ownerDirectory).normalize();
        if (!directory.startsWith(base)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid upload location.");
        }
        String filename = UUID.randomUUID() + "." + extension;
        try {
            Files.createDirectories(directory);
            Path target = directory.resolve(filename).normalize();
            if (!target.startsWith(directory)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid file name.");
            }
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not save the uploaded image.");
        }
        return isPrivate
                ? "/api/files/request-image/" + filename
                : "/uploads/" + ownerDirectory + "/" + filename;
    }

    /**
     * Serves a private request image only to the request owner, an admin, or a
     * worker the request was distributed to. The request row is found by its
     * stored URL, so the caller cannot substitute another request's id.
     */
    public Resource loadRequestImage(String filename, User user) {
        if (filename == null || !SAFE_NAME.matcher(filename).matches()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Image not found.");
        }
        String url = "/api/files/request-image/" + filename;
        ServiceRequest request = requestRepository.findFirstByImageUrl(url)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Image not found."));

        boolean owner = request.getCustomer().getId().equals(user.getId());
        boolean admin = user.getRole() == Role.ADMIN;
        if (!owner && !admin) {
            if (user.getRole() != Role.WORKER) {
                throw new ApiException(HttpStatus.FORBIDDEN, "You do not have access to this image.");
            }
            WorkerProfile worker = workerProfileRepository.findByUserId(user.getId()).orElse(null);
            if (worker == null || !canSeeRequestImage(request, worker)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "You do not have access to this image.");
            }
        }

        Path file = privateRoot.resolve("u" + request.getCustomer().getId()).resolve(filename).normalize();
        if (!file.startsWith(privateRoot)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Image not found.");
        }
        try {
            if (!Files.isRegularFile(file)) {
                throw new ApiException(HttpStatus.NOT_FOUND, "Image not found.");
            }
            return new UrlResource(file.toUri());
        } catch (MalformedURLException ex) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Image not found.");
        }
    }

    /**
     * Mirrors request visibility: a recipient always qualifies, and so does a
     * matching worker while an ALL_MATCHING request is still open (that worker
     * can already open the request itself).
     */
    private boolean canSeeRequestImage(ServiceRequest request, WorkerProfile worker) {
        if (recipientRepository.existsByRequestIdAndWorkerId(request.getId(), worker.getId())) {
            return true;
        }
        boolean open = request.getStatus() == RequestStatus.OPEN
                || request.getStatus() == RequestStatus.QUOTATIONS_RECEIVED;
        if (!open || request.getDistributionMode() != DistributionMode.ALL_MATCHING) {
            return false;
        }
        return workerProfileRepository.findMatchingWorkers(
                        request.getCategory().getId(), request.getCity(),
                        request.getPincode() == null ? "" : request.getPincode())
                .stream().anyMatch(candidate -> candidate.getId().equals(worker.getId()));
    }

    public MediaType mediaTypeFor(String filename) {
        String lower = filename.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".png")) {
            return MediaType.IMAGE_PNG;
        }
        if (lower.endsWith(".gif")) {
            return MediaType.IMAGE_GIF;
        }
        if (lower.endsWith(".webp")) {
            return MediaType.parseMediaType("image/webp");
        }
        return MediaType.IMAGE_JPEG;
    }

    /** Every stored upload counts towards a bounded disk budget. */
    private void enforceQuota(long incomingBytes) {
        long files = 0;
        long bytes = 0;
        for (Path base : new Path[]{root, privateRoot}) {
            try (var walk = Files.walk(base)) {
                for (Path path : (Iterable<Path>) walk.filter(Files::isRegularFile)::iterator) {
                    files++;
                    try {
                        bytes += Files.size(path);
                    } catch (IOException ignored) {
                        // A file that vanishes mid-scan simply stops counting.
                    }
                }
            } catch (IOException ex) {
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not check upload storage.");
            }
        }
        if (files + 1 > maxFiles) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "The image storage file limit has been reached. Delete old images before uploading more.");
        }
        if (bytes + incomingBytes > maxTotalBytes) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "The image storage quota has been reached. Delete old images before uploading more.");
        }
    }

    /**
     * The browser-supplied content type and filename are not trusted. The file must
     * actually start with a supported image signature before it is stored.
     */
    private String detectImageExtension(MultipartFile file) {
        byte[] header = new byte[12];
        try (InputStream input = file.getInputStream()) {
            int read = input.readNBytes(header, 0, header.length);
            if (read < 4) {
                return null;
            }
            int b0 = header[0] & 0xFF;
            int b1 = header[1] & 0xFF;
            int b2 = header[2] & 0xFF;
            int b3 = header[3] & 0xFF;
            if (b0 == 0xFF && b1 == 0xD8 && b2 == 0xFF) {
                return "jpg";
            }
            if (b0 == 0x89 && b1 == 0x50 && b2 == 0x4E && b3 == 0x47) {
                return "png";
            }
            if (b0 == 0x47 && b1 == 0x49 && b2 == 0x46 && b3 == 0x38) {
                return "gif";
            }
            if (read >= 12 && b0 == 0x52 && b1 == 0x49 && b2 == 0x46 && b3 == 0x46
                    && header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50) {
                return "webp";
            }
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The uploaded image could not be read.");
        }
        return null;
    }
}
