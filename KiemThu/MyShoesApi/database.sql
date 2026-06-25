IF DB_ID(N'MyShoesDb') IS NULL
BEGIN
    CREATE DATABASE MyShoesDb;
END
GO

USE MyShoesDb;
GO

IF OBJECT_ID('Users', 'U') IS NULL
BEGIN
    CREATE TABLE Users (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        FullName NVARCHAR(100) NOT NULL,
        Email NVARCHAR(150) NOT NULL UNIQUE,
        Password NVARCHAR(100) NOT NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
END

IF OBJECT_ID('Products', 'U') IS NULL
BEGIN
    CREATE TABLE Products (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        Name NVARCHAR(200) NOT NULL,
        Price INT NOT NULL,
        ImageUrl NVARCHAR(MAX) NOT NULL,
        Badge NVARCHAR(20) NOT NULL DEFAULT 'new',
        Sold INT NOT NULL DEFAULT 0,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
END

IF OBJECT_ID('Orders', 'U') IS NULL
BEGIN
    CREATE TABLE Orders (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        OrderCode NVARCHAR(30) NOT NULL UNIQUE,
        CustomerName NVARCHAR(100) NOT NULL,
        Phone NVARCHAR(30) NOT NULL,
        Email NVARCHAR(150) NULL,
        Address NVARCHAR(300) NOT NULL,
        Payment NVARCHAR(100) NOT NULL,
        SubTotal INT NOT NULL,
        Shipping INT NOT NULL,
        Total INT NOT NULL,
        Status NVARCHAR(50) NOT NULL DEFAULT N'Chờ xác nhận',
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
END

IF OBJECT_ID('OrderItems', 'U') IS NULL
BEGIN
    CREATE TABLE OrderItems (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        OrderId INT NOT NULL,
        ProductTitle NVARCHAR(200) NOT NULL,
        Price INT NOT NULL,
        ImageUrl NVARCHAR(MAX) NOT NULL,
        Quantity INT NOT NULL,
        CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (OrderId) REFERENCES Orders(Id) ON DELETE CASCADE
    );
END
