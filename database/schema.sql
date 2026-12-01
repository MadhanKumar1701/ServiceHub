
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) DEFAULT NULL,
  `email` varchar(150) NOT NULL,
  `first_name` varchar(60) NOT NULL,
  `last_name` varchar(60) NOT NULL,
  `password` varchar(100) NOT NULL,
  `phone` varchar(15) NOT NULL,
  `role` enum('ADMIN','CUSTOMER','WORKER') NOT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  `address_line` varchar(200) DEFAULT NULL,
  `area` varchar(100) DEFAULT NULL,
  `city` varchar(100) DEFAULT NULL,
  `pincode` varchar(10) DEFAULT NULL,
  `profile_picture_url` varchar(1000) DEFAULT NULL,
  `state` varchar(100) DEFAULT NULL,
  `active` bit(1) NOT NULL,
  `town` varchar(100) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UK_6dotkott2kjsp8vw4d0m25fb7` (`email`),
  UNIQUE KEY `UK_du5v5sr43g5bfnji4vb8hg5s3` (`phone`),
  KEY `idx_users_role` (`role`)
) ENGINE=InnoDB AUTO_INCREMENT=32 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `worker_profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `worker_profiles` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `average_rating` decimal(3,2) NOT NULL,
  `bio` varchar(255) DEFAULT NULL,
  `experience_years` int DEFAULT NULL,
  `hourly_rate` decimal(10,2) DEFAULT NULL,
  `is_approved` bit(1) DEFAULT NULL,
  `profile_image_url` varchar(255) DEFAULT NULL,
  `total_ratings` int DEFAULT NULL,
  `category_id` bigint DEFAULT NULL,
  `user_id` bigint NOT NULL,
  `available_days` varchar(255) DEFAULT NULL,
  `available_time` varchar(255) DEFAULT NULL,
  `certifications` varchar(255) DEFAULT NULL,
  `emergency_service` bit(1) DEFAULT NULL,
  `gov_id_url` varchar(1000) DEFAULT NULL,
  `languages_known` varchar(255) DEFAULT NULL,
  `portfolio_urls` varchar(2000) DEFAULT NULL,
  `skills` varchar(1000) DEFAULT NULL,
  `working_radius` double DEFAULT NULL,
  `approved` bit(1) NOT NULL,
  `available` bit(1) NOT NULL,
  `available_from` varchar(20) DEFAULT NULL,
  `available_to` varchar(20) DEFAULT NULL,
  `created_at` datetime(6) DEFAULT NULL,
  `daily_rate` decimal(10,2) DEFAULT NULL,
  `description` varchar(2000) DEFAULT NULL,
  `languages` varchar(100) DEFAULT NULL,
  `occupation` varchar(100) NOT NULL,
  `profile_photo_url` varchar(500) DEFAULT NULL,
  `total_reviews` int NOT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  `working_days` varchar(100) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UK_ljmkjf5tk6w2jt5w4q7rnv3er` (`user_id`),
  KEY `idx_worker_category` (`category_id`),
  CONSTRAINT `FKcnisf432fdaiietnktm4a06nt` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `FKk9nsiudj7l4p883u9a1syc3y6` FOREIGN KEY (`category_id`) REFERENCES `service_categories` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=26 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `service_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `service_categories` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `active` bit(1) NOT NULL,
  `description` varchar(300) DEFAULT NULL,
  `icon` varchar(60) DEFAULT NULL,
  `name` varchar(80) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UK3ik7fw1s6ksl14tdpyw9ml0t1` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `worker_service_areas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `worker_service_areas` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `area` varchar(100) NOT NULL,
  `city` varchar(100) NOT NULL,
  `pincode` varchar(10) NOT NULL,
  `worker_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_worker_service_area` (`worker_id`,`city`,`area`,`pincode`),
  KEY `idx_service_area_city` (`city`),
  CONSTRAINT `FKgjsgpfs6tuv65yyl8nakdihcb` FOREIGN KEY (`worker_id`) REFERENCES `worker_profiles` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=32 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `service_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `service_requests` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `address_line` varchar(200) NOT NULL,
  `area` varchar(100) DEFAULT NULL,
  `budget` decimal(10,2) DEFAULT NULL,
  `city` varchar(100) NOT NULL,
  `created_at` datetime(6) DEFAULT NULL,
  `description` varchar(2000) NOT NULL,
  `distribution_mode` enum('ALL_MATCHING','SELECTED') NOT NULL,
  `duration_hours` int NOT NULL,
  `image_url` varchar(500) DEFAULT NULL,
  `pincode` varchar(10) DEFAULT NULL,
  `preferred_date` date DEFAULT NULL,
  `preferred_time` time(6) DEFAULT NULL,
  `status` enum('BOOKED','CANCELLED','COMPLETED','OPEN','QUOTATIONS_RECEIVED','QUOTATION_SELECTED') NOT NULL,
  `title` varchar(150) NOT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  `urgency` enum('NORMAL','URGENT') NOT NULL,
  `category_id` bigint NOT NULL,
  `customer_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_request_customer` (`customer_id`),
  KEY `idx_request_city` (`city`),
  KEY `idx_request_status` (`status`),
  KEY `FKqk1f2y1ooyf452jlhq7sow5dm` (`category_id`),
  CONSTRAINT `FKqk1f2y1ooyf452jlhq7sow5dm` FOREIGN KEY (`category_id`) REFERENCES `service_categories` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `request_recipients`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `request_recipients` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) DEFAULT NULL,
  `request_id` bigint NOT NULL,
  `worker_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_request_recipient` (`request_id`,`worker_id`),
  KEY `idx_recipient_worker` (`worker_id`),
  CONSTRAINT `FKe586d0h8x4h0s5lqn6g4miqyc` FOREIGN KEY (`worker_id`) REFERENCES `worker_profiles` (`id`),
  CONSTRAINT `FKgwxdxjjp06p2ggkxsf3px8ldq` FOREIGN KEY (`request_id`) REFERENCES `service_requests` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `quotations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `quotations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `amount` decimal(10,2) NOT NULL,
  `available_date` date DEFAULT NULL,
  `available_time` time(6) DEFAULT NULL,
  `created_at` datetime(6) DEFAULT NULL,
  `estimated_hours` int DEFAULT NULL,
  `estimated_total` decimal(10,2) NOT NULL,
  `notes` varchar(1000) DEFAULT NULL,
  `pricing_type` enum('DAILY','FIXED','HOURLY') NOT NULL,
  `status` enum('ACCEPTED','CLOSED','EXPIRED','PENDING','REJECTED') NOT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  `valid_until` date DEFAULT NULL,
  `request_id` bigint NOT NULL,
  `worker_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_quotation_request_worker` (`request_id`,`worker_id`),
  KEY `idx_quotation_request` (`request_id`),
  KEY `idx_quotation_worker` (`worker_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `bookings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bookings` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `amount` decimal(10,2) NOT NULL,
  `cancellation_reason` varchar(500) DEFAULT NULL,
  `completed_at` datetime(6) DEFAULT NULL,
  `created_at` datetime(6) DEFAULT NULL,
  `notes` varchar(1000) DEFAULT NULL,
  `scheduled_date` date NOT NULL,
  `scheduled_time` time(6) NOT NULL,
  `started_at` datetime(6) DEFAULT NULL,
  `status` enum('AWAITING_WORKER_CONFIRMATION','CANCELLED','COMPLETED','CONFIRMED','IN_PROGRESS','REJECTED') NOT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  `customer_id` bigint NOT NULL,
  `quotation_id` bigint NOT NULL,
  `request_id` bigint NOT NULL,
  `worker_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_booking_request` (`request_id`),
  UNIQUE KEY `uk_booking_quotation` (`quotation_id`),
  KEY `idx_booking_worker` (`worker_id`),
  CONSTRAINT `FKsiqjc1a58h6m805321sp8glns` FOREIGN KEY (`request_id`) REFERENCES `service_requests` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `reviews`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `reviews` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `comment` varchar(1000) DEFAULT NULL,
  `created_at` datetime(6) DEFAULT NULL,
  `rating` int NOT NULL,
  `booking_id` bigint NOT NULL,
  `customer_id` bigint NOT NULL,
  `worker_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_review_booking` (`booking_id`),
  KEY `idx_review_worker` (`worker_id`),
  KEY `FKkquncb1glvrldaui8v52xfd5q` (`customer_id`),
  CONSTRAINT `FK28an517hrxtt2bsg93uefugrm` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`),
  CONSTRAINT `FKanop8qniqlmgba1gcftibdqsb` FOREIGN KEY (`worker_id`) REFERENCES `worker_profiles` (`id`),
  CONSTRAINT `FKkquncb1glvrldaui8v52xfd5q` FOREIGN KEY (`customer_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) DEFAULT NULL,
  `link` varchar(300) DEFAULT NULL,
  `message` varchar(500) NOT NULL,
  `is_read` bit(1) NOT NULL,
  `title` varchar(150) NOT NULL,
  `type` varchar(40) NOT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_notification_user` (`user_id`),
  KEY `idx_notification_unread` (`user_id`,`is_read`),
  CONSTRAINT `FK9y21adhxn0ayjhfocscqox7bh` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

