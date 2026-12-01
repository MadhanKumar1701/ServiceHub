package com.servicehub.service;

import com.servicehub.dto.NotificationResponse;
import com.servicehub.entity.Notification;
import com.servicehub.entity.User;
import com.servicehub.exception.ApiException;
import com.servicehub.mapper.DtoMapper;
import com.servicehub.repository.NotificationRepository;
import com.servicehub.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final CurrentUserService currentUserService;

    /** Used by other services to push an in-app notification to a user. */
    public void notify(User user, String type, String title, String message, String link) {
        notificationRepository.save(new Notification(user, type, title, message, link));
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> myNotifications(boolean unreadOnly) {
        User user = currentUserService.getCurrentUser();
        List<Notification> list = unreadOnly
                ? notificationRepository.findByUserIdAndReadFalseOrderByCreatedAtDesc(user.getId())
                : notificationRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        return list.stream().map(DtoMapper::toNotification).toList();
    }

    @Transactional(readOnly = true)
    public long unreadCount() {
        return notificationRepository.countByUserIdAndReadFalse(currentUserService.getCurrentUser().getId());
    }

    @Transactional
    public void markAsRead(Long id) {
        User user = currentUserService.getCurrentUser();
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Notification not found."));
        if (!notification.getUser().getId().equals(user.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only modify your own notifications.");
        }
        notification.setRead(true);
        notificationRepository.save(notification);
    }

    @Transactional
    public int markAllAsRead() {
        return notificationRepository.markAllAsRead(currentUserService.getCurrentUser().getId());
    }
}
