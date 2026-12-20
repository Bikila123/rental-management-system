CREATE TABLE `organizations` (
	`id` char(36) NOT NULL,
	`name` varchar(160) NOT NULL,
	`slug` varchar(160) NOT NULL,
	`plan` enum('STARTER','PROFESSIONAL','ENTERPRISE') NOT NULL DEFAULT 'STARTER',
	`currency` varchar(3) NOT NULL DEFAULT 'USD',
	`tax_rate` decimal(5,2) NOT NULL DEFAULT 0,
	`invoice_prefix` varchar(10) NOT NULL DEFAULT 'INV',
	`next_invoice_number` int NOT NULL DEFAULT 1,
	`email` varchar(254),
	`phone` varchar(40),
	`address` text,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `organizations_id` PRIMARY KEY(`id`),
	CONSTRAINT `organizations_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` char(36) NOT NULL,
	`organization_id` char(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`email` varchar(254) NOT NULL,
	`password_hash` varchar(100) NOT NULL,
	`role` enum('OWNER','ADMIN','MANAGER','ACCOUNTANT') NOT NULL DEFAULT 'MANAGER',
	`is_active` boolean NOT NULL DEFAULT true,
	`last_login_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `buildings` (
	`id` char(36) NOT NULL,
	`organization_id` char(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`code` varchar(20),
	`address` varchar(300),
	`city` varchar(120),
	`floors_count` int NOT NULL DEFAULT 1,
	`basement_floors` int NOT NULL DEFAULT 0,
	`description` text,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `buildings_id` PRIMARY KEY(`id`),
	CONSTRAINT `buildings_organization_name_unique` UNIQUE(`organization_id`,`name`)
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` char(36) NOT NULL,
	`organization_id` char(36) NOT NULL,
	`building_id` char(36) NOT NULL,
	`room_number` varchar(20) NOT NULL,
	`floor` int NOT NULL DEFAULT 0,
	`type` enum('SHOP','OFFICE','RESTAURANT','KIOSK','STUDIO','HALL','STORAGE','OTHER') NOT NULL DEFAULT 'SHOP',
	`area_sqm` decimal(10,2),
	`monthly_rent` decimal(14,2) NOT NULL DEFAULT 0,
	`status` enum('VACANT','OCCUPIED','RESERVED','MAINTENANCE') NOT NULL DEFAULT 'VACANT',
	`description` text,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `rooms_id` PRIMARY KEY(`id`),
	CONSTRAINT `rooms_building_number_unique` UNIQUE(`building_id`,`room_number`)
);
--> statement-breakpoint
CREATE TABLE `tenants` (
	`id` char(36) NOT NULL,
	`organization_id` char(36) NOT NULL,
	`business_name` varchar(160) NOT NULL,
	`business_category` enum('RETAIL_STORE','CAFE','RESTAURANT','BARBERSHOP','BEAUTY_SALON','GYM','DECOR','CLOTHING','ELECTRONICS','PHARMACY','CLINIC','SUPERMARKET','BANK','OFFICE','OTHER') NOT NULL DEFAULT 'OTHER',
	`contact_person` varchar(120),
	`phone` varchar(40),
	`email` varchar(254),
	`tax_id` varchar(60),
	`trade_license_number` varchar(60),
	`notes` text,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `tenants_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `leases` (
	`id` char(36) NOT NULL,
	`organization_id` char(36) NOT NULL,
	`room_id` char(36) NOT NULL,
	`tenant_id` char(36) NOT NULL,
	`start_date` date NOT NULL,
	`end_date` date NOT NULL,
	`monthly_rent` decimal(14,2) NOT NULL,
	`service_charge` decimal(14,2) NOT NULL DEFAULT 0,
	`security_deposit` decimal(14,2) NOT NULL DEFAULT 0,
	`billing_cycle_months` int NOT NULL DEFAULT 1,
	`payment_due_days` int NOT NULL DEFAULT 5,
	`status` enum('ACTIVE','TERMINATED','EXPIRED') NOT NULL DEFAULT 'ACTIVE',
	`terminated_on` date,
	`termination_reason` text,
	`notes` text,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `leases_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invoice_items` (
	`id` char(36) NOT NULL,
	`invoice_id` char(36) NOT NULL,
	`description` varchar(300) NOT NULL,
	`quantity` decimal(10,2) NOT NULL DEFAULT 1,
	`unit_price` decimal(14,2) NOT NULL,
	`amount` decimal(14,2) NOT NULL,
	CONSTRAINT `invoice_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invoices` (
	`id` char(36) NOT NULL,
	`organization_id` char(36) NOT NULL,
	`tenant_id` char(36) NOT NULL,
	`lease_id` char(36),
	`room_id` char(36),
	`invoice_number` varchar(40) NOT NULL,
	`issue_date` date NOT NULL,
	`due_date` date NOT NULL,
	`period_start` date,
	`period_end` date,
	`subtotal` decimal(14,2) NOT NULL,
	`tax_rate` decimal(5,2) NOT NULL DEFAULT 0,
	`tax_amount` decimal(14,2) NOT NULL DEFAULT 0,
	`total` decimal(14,2) NOT NULL,
	`amount_paid` decimal(14,2) NOT NULL DEFAULT 0,
	`status` enum('ISSUED','PARTIALLY_PAID','PAID','VOID') NOT NULL DEFAULT 'ISSUED',
	`notes` text,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `invoices_id` PRIMARY KEY(`id`),
	CONSTRAINT `invoices_organization_number_unique` UNIQUE(`organization_id`,`invoice_number`),
	CONSTRAINT `invoices_lease_period_unique` UNIQUE(`lease_id`,`period_start`)
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` char(36) NOT NULL,
	`organization_id` char(36) NOT NULL,
	`invoice_id` char(36) NOT NULL,
	`tenant_id` char(36) NOT NULL,
	`amount` decimal(14,2) NOT NULL,
	`paid_on` date NOT NULL,
	`method` enum('CASH','BANK_TRANSFER','MOBILE_MONEY','CHEQUE','CARD','OTHER') NOT NULL DEFAULT 'CASH',
	`reference` varchar(120),
	`notes` text,
	`received_by_id` char(36),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `maintenance_requests` (
	`id` char(36) NOT NULL,
	`organization_id` char(36) NOT NULL,
	`building_id` char(36) NOT NULL,
	`room_id` char(36),
	`tenant_id` char(36),
	`title` varchar(160) NOT NULL,
	`description` text,
	`category` enum('ELECTRICAL','PLUMBING','HVAC','CLEANING','SECURITY','STRUCTURAL','ELEVATOR','OTHER') NOT NULL DEFAULT 'OTHER',
	`priority` enum('LOW','MEDIUM','HIGH','URGENT') NOT NULL DEFAULT 'MEDIUM',
	`status` enum('OPEN','IN_PROGRESS','RESOLVED','CANCELLED') NOT NULL DEFAULT 'OPEN',
	`cost` decimal(14,2),
	`resolved_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `maintenance_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `buildings` ADD CONSTRAINT `buildings_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rooms` ADD CONSTRAINT `rooms_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rooms` ADD CONSTRAINT `rooms_building_id_buildings_id_fk` FOREIGN KEY (`building_id`) REFERENCES `buildings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tenants` ADD CONSTRAINT `tenants_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `leases` ADD CONSTRAINT `leases_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `leases` ADD CONSTRAINT `leases_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `leases` ADD CONSTRAINT `leases_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoice_items` ADD CONSTRAINT `invoice_items_invoice_id_invoices_id_fk` FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_lease_id_leases_id_fk` FOREIGN KEY (`lease_id`) REFERENCES `leases`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_invoice_id_invoices_id_fk` FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_received_by_id_users_id_fk` FOREIGN KEY (`received_by_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `maintenance_requests` ADD CONSTRAINT `maintenance_requests_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `maintenance_requests` ADD CONSTRAINT `maintenance_requests_building_id_buildings_id_fk` FOREIGN KEY (`building_id`) REFERENCES `buildings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `maintenance_requests` ADD CONSTRAINT `maintenance_requests_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `maintenance_requests` ADD CONSTRAINT `maintenance_requests_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `users_organization_idx` ON `users` (`organization_id`);--> statement-breakpoint
CREATE INDEX `rooms_organization_status_idx` ON `rooms` (`organization_id`,`status`);--> statement-breakpoint
CREATE INDEX `tenants_organization_category_idx` ON `tenants` (`organization_id`,`business_category`);--> statement-breakpoint
CREATE INDEX `leases_organization_status_idx` ON `leases` (`organization_id`,`status`);--> statement-breakpoint
CREATE INDEX `leases_room_status_idx` ON `leases` (`room_id`,`status`);--> statement-breakpoint
CREATE INDEX `leases_tenant_idx` ON `leases` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `invoice_items_invoice_idx` ON `invoice_items` (`invoice_id`);--> statement-breakpoint
CREATE INDEX `invoices_organization_status_due_idx` ON `invoices` (`organization_id`,`status`,`due_date`);--> statement-breakpoint
CREATE INDEX `invoices_tenant_idx` ON `invoices` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `payments_organization_paid_on_idx` ON `payments` (`organization_id`,`paid_on`);--> statement-breakpoint
CREATE INDEX `payments_invoice_idx` ON `payments` (`invoice_id`);--> statement-breakpoint
CREATE INDEX `maintenance_organization_status_idx` ON `maintenance_requests` (`organization_id`,`status`);