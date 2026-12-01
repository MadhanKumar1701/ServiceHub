package com.servicehub.controller;

import com.servicehub.entity.User;
import com.servicehub.security.CurrentUserService;
import com.servicehub.service.FileStorageService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api/files")
@RequiredArgsConstructor
@Tag(name = "Files")
public class FileController {

    private final FileStorageService fileStorageService;
    private final CurrentUserService currentUserService;

    /**
     * Uploads are authenticated. The owner is taken from the JWT, never from a
     * client-supplied field. {@code purpose=request} stores a private reference
     * image for a service request; the default stores a public profile photo.
     */
    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, String> upload(@RequestParam("file") MultipartFile file,
                                      @RequestParam(value = "purpose", defaultValue = "profile") String purpose) {
        User user = currentUserService.getCurrentUser();
        return Map.of("url", fileStorageService.storeImage(file, user.getId(), purpose));
    }

    /**
     * Private request images are not static assets: access requires a valid JWT
     * and is limited to the request owner, an admin or a recipient worker.
     */
    @GetMapping("/request-image/{filename}")
    public ResponseEntity<Resource> requestImage(@PathVariable String filename) {
        User user = currentUserService.getCurrentUser();
        Resource resource = fileStorageService.loadRequestImage(filename, user);
        return ResponseEntity.ok()
                .contentType(fileStorageService.mediaTypeFor(filename))
                .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePrivate())
                .body(resource);
    }
}
