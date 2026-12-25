-- MySQL schema for the self-hosted (droplet) version of affiliate-articles.
-- Mirrors db/schema.ts (Postgres/Drizzle) from the Next.js app.

CREATE TABLE IF NOT EXISTS `Category` (
  `id` VARCHAR(64) PRIMARY KEY,
  `slug` VARCHAR(191) NOT NULL UNIQUE,
  `translations` JSON NOT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Article` (
  `id` VARCHAR(64) PRIMARY KEY,
  `slug` VARCHAR(191) NOT NULL UNIQUE,
  `categoryId` VARCHAR(64) NOT NULL,
  `content` JSON NOT NULL,
  `published` BOOLEAN NOT NULL DEFAULT TRUE,
  `showImages` BOOLEAN NOT NULL DEFAULT FALSE,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE CASCADE,
  INDEX `idx_article_category` (`categoryId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Quizzes (second main site section next to articles). Separate tables so
-- the article side is untouched. `type`: 'scored' (right/wrong answers ->
-- score tiers) or 'personality' (answers map to a result). `content` JSON:
-- { images:{cover}, structure:{questions:[{correct,options:[{result}]}],
-- results:[{minPercent}]}, <locale>:{title,intro,questions:[{text,explanation,
-- options:[{text}]}],results:[{title,description,cta}]} } - language-neutral
-- scoring data lives in `structure`, all text per locale.
CREATE TABLE IF NOT EXISTS `QuizCategory` (
  `id` VARCHAR(64) PRIMARY KEY,
  `slug` VARCHAR(191) NOT NULL UNIQUE,
  `translations` JSON NOT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Quiz` (
  `id` VARCHAR(64) PRIMARY KEY,
  `slug` VARCHAR(191) NOT NULL UNIQUE,
  `categoryId` VARCHAR(64) NULL,
  `type` VARCHAR(16) NOT NULL DEFAULT 'scored',
  `content` JSON NOT NULL,
  `published` BOOLEAN NOT NULL DEFAULT FALSE,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`categoryId`) REFERENCES `QuizCategory`(`id`) ON DELETE SET NULL,
  INDEX `idx_quiz_category` (`categoryId`),
  INDEX `idx_quiz_published` (`published`, `createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Ad` (
  `id` VARCHAR(64) PRIMARY KEY,
  `imageUrl` VARCHAR(512) NOT NULL,
  `partnerUrl` VARCHAR(1024) NOT NULL,
  `placement` VARCHAR(32) NOT NULL DEFAULT 'in_content',
  `aspectRatio` VARCHAR(32) NOT NULL DEFAULT 'banner_wide',
  `category` VARCHAR(32) NOT NULL DEFAULT 'casino',
  `country` CHAR(2) DEFAULT NULL,
  `countries` TEXT DEFAULT NULL,
  `countryUrls` TEXT DEFAULT NULL,
  `locale` VARCHAR(8) DEFAULT NULL,
  `translations` JSON DEFAULT NULL,
  `active` BOOLEAN NOT NULL DEFAULT TRUE,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_ad_placement` (`placement`, `aspectRatio`, `active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `AdClick` (
  `id` VARCHAR(64) PRIMARY KEY,
  `adId` VARCHAR(64) NOT NULL,
  `locale` VARCHAR(8) NOT NULL,
  `path` VARCHAR(512),
  `placement` VARCHAR(32),
  `visitorId` VARCHAR(64),
  `sourcePath` VARCHAR(512),
  `ip` VARCHAR(64),
  `country` VARCHAR(64),
  `browser` VARCHAR(64),
  `os` VARCHAR(64),
  `deviceType` VARCHAR(32),
  `inApp` BOOLEAN NOT NULL DEFAULT FALSE,
  `escapeOutcome` VARCHAR(16),
  `visitorType` VARCHAR(8) NULL,
  `botName` VARCHAR(64) NULL,
  `botAgent` VARCHAR(64) NULL,
  `botCategory` VARCHAR(16) NULL,
  `userAgent` VARCHAR(512) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_adclick_ad` (`adId`),
  INDEX `idx_adclick_createdAt` (`createdAt`),
  INDEX `idx_adclick_type_createdAt` (`visitorType`, `createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Visit` (
  `id` VARCHAR(64) PRIMARY KEY,
  `visitorId` VARCHAR(64) NOT NULL,
  `path` VARCHAR(512) NOT NULL,
  `locale` VARCHAR(8) NOT NULL,
  `ip` VARCHAR(64) NOT NULL,
  `country` VARCHAR(64),
  `browser` VARCHAR(64),
  `os` VARCHAR(64),
  `deviceType` VARCHAR(32),
  `referrer` VARCHAR(1024),
  `visitorType` VARCHAR(8) NULL,
  `botName` VARCHAR(64) NULL,
  `botAgent` VARCHAR(64) NULL,
  `botCategory` VARCHAR(16) NULL,
  `userAgent` VARCHAR(512) NULL,
  `engagedMs` INT NULL,
  `maxScroll` TINYINT UNSIGNED NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_visit_visitor` (`visitorId`),
  INDEX `idx_visit_createdAt` (`createdAt`),
  INDEX `idx_visit_type_createdAt` (`visitorType`, `createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `Setting` (
  `id` VARCHAR(64) PRIMARY KEY DEFAULT 'singleton',
  `rewardedDelaySeconds` INT NOT NULL DEFAULT 5,
  `rewardedScrollPercent` INT NOT NULL DEFAULT 50,
  `rewardedRepeatEnabled` BOOLEAN NOT NULL DEFAULT FALSE,
  `rewardedRepeatSeconds` INT NOT NULL DEFAULT 30,
  `blacklistedIps` TEXT,
  `adCountries` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `Setting` (`id`, `rewardedDelaySeconds`, `rewardedScrollPercent`, `rewardedRepeatEnabled`, `rewardedRepeatSeconds`)
VALUES ('singleton', 5, 50, FALSE, 30);
