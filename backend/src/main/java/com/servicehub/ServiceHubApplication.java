package com.servicehub;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

/**
 * The API authenticates exclusively with signed JWTs, so Boot's generated
 * in-memory "user" account is excluded: there is no username/password login
 * path that could fall back to a printed development password.
 */
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class ServiceHubApplication {

    public static void main(String[] args) {
        SpringApplication.run(ServiceHubApplication.class, args);
    }
}
