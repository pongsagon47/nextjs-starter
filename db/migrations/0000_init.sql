CREATE TABLE `user` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`username` varchar(100) NOT NULL,
	`name` varchar(200) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `user_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_user_username` UNIQUE(`username`)
);
--> statement-breakpoint
CREATE TABLE `item` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(200) NOT NULL,
	`name_key` varchar(200) GENERATED ALWAYS AS (lower(replace(name, ' ', ''))) STORED,
	`note` varchar(500),
	`status` enum('draft','active','archived') NOT NULL DEFAULT 'draft',
	`created_by_id` int unsigned NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `item_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_item_name_key` UNIQUE(`name_key`)
);
--> statement-breakpoint
ALTER TABLE `item` ADD CONSTRAINT `fk_item_created_by` FOREIGN KEY (`created_by_id`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `ix_item_status` ON `item` (`status`);