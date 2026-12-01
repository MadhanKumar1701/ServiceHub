package com.servicehub.service;

import com.servicehub.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.UUID;

@Service
public class FileStorageService {

    private static final long MAX_BYTES = 5 * 1024 * 1024;
    private final Path root;

    public FileStorageService(@Value("${app.uploads.dir}") String uploadDir) throws IOException {
        this.root = Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(root);
    }

    public String storeImage(MultipartFile file) {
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
        String filename = UUID.randomUUID() + "." + extension;
        try {
            Files.copy(file.getInputStream(), root.resolve(filename), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not save the uploaded image.");
        }
        return "/uploads/" + filename;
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
