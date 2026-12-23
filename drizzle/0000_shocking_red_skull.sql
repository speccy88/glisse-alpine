CREATE TABLE `rank_records` (
	`rider` text NOT NULL,
	`track` integer NOT NULL,
	`mode` text NOT NULL,
	`time` real NOT NULL,
	`count` integer NOT NULL,
	`style` integer NOT NULL,
	PRIMARY KEY(`rider`, `track`, `mode`),
	FOREIGN KEY (`rider`) REFERENCES `rank_riders`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `rank_fast` ON `rank_records` (`track`,`mode`,`time`);--> statement-breakpoint
CREATE INDEX `rank_stars` ON `rank_records` (`track`,`mode`,`count`);--> statement-breakpoint
CREATE INDEX `rank_style` ON `rank_records` (`track`,`mode`,`style`);--> statement-breakpoint
CREATE TABLE `rank_riders` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`profile` text NOT NULL,
	`alias` text NOT NULL,
	`avatar` integer NOT NULL,
	`ticket` text,
	`started` integer,
	`track` integer,
	`mode` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rank_owner_profile` ON `rank_riders` (`owner`,`profile`);--> statement-breakpoint
CREATE UNIQUE INDEX `rank_alias` ON `rank_riders` (`alias`);