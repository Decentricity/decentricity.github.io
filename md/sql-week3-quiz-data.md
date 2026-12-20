# SQL Week 3 Graded Quiz Data

Database: `telecom_customers_purchases`

## `customer_t`

| customer_id | customer_name | customer_age | city | tenure | plan |
| --- | --- | --- | --- | --- | --- |
| 1 | Hary | 21 | New York | 1 | Monthly |
| 2 | John | 42 | Los Angeles | 2 | Yearly |
| 3 | Shawn | 19 | Chicago | 5 | Monthly |
| 4 | Peter | 35 | Chicago | 8 | Half-Yearly |

## `purchase`

| purchase_id | customer_id | purchase_date | quantity | price |
| --- | --- | --- | --- | --- |
| 1 | 1 | 2024-03-19 | 2 | 16.00 |
| 2 | 2 | 2024-03-20 | 3 | 25.00 |
| 3 | 3 | 2024-03-21 | 1 | 4.00 |
| 4 | 4 | 2024-03-22 | 2 | 20.00 |

## Quick Notes

- `price` is the total purchase price (not unit price).
- `Hary` is spelled with one `r`.
- `quantity = 2` is tied between Hary and Peter.

## Raw SQL

```sql
CREATE DATABASE `telecom_customers_purchases`;
USE `telecom_customers_purchases`;

CREATE TABLE `customer_t` (
  `customer_id` INTEGER PRIMARY KEY,
  `customer_name` TEXT DEFAULT NULL,
  `customer_age` INTEGER DEFAULT NULL,
  `city` TEXT DEFAULT NULL,
  `tenure` INTEGER DEFAULT NULL,
  `plan` TEXT DEFAULT NULL
);
INSERT INTO `customer_t` VALUES
(1, 'Hary', 21, 'New York', 1, 'Monthly'),
(2, 'John', 42, 'Los Angeles', 2, 'Yearly'),
(3, 'Shawn', 19, 'Chicago', 5, 'Monthly'),
(4, 'Peter', 35, 'Chicago', 8, 'Half-Yearly');

CREATE TABLE `purchase` (
  `purchase_id` INTEGER PRIMARY KEY,
  `customer_id` INTEGER,
  `purchase_date` TEXT,
  `quantity` INTEGER,
  `price` REAL
);
INSERT INTO `purchase` VALUES
(1, 1, '2024-03-19', 2, 16.00),
(2, 2, '2024-03-20', 3, 25.00),
(3, 3, '2024-03-21', 1, 4.00),
(4, 4, '2024-03-22', 2, 20.00);
```
