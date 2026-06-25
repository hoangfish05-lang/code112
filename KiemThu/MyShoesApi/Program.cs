using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.FileProviders;
using System.Data;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddCors(options =>
{
    options.AddPolicy("MyShoesCors", policy =>
    {
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod();
    });
});

var app = builder.Build();
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("Missing DefaultConnection.");

await EnsureDatabaseAsync(connectionString);

app.UseCors("MyShoesCors");

var staticRoot = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, ".."));
app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/MyShoesApi"))
    {
        context.Response.StatusCode = StatusCodes.Status404NotFound;
        return;
    }

    await next();
});

app.UseDefaultFiles(new DefaultFilesOptions
{
    FileProvider = new PhysicalFileProvider(staticRoot)
});
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(staticRoot),
    ContentTypeProvider = new FileExtensionContentTypeProvider()
});

app.MapPost("/api/register", async (RegisterRequest request) =>
{
    await using var connection = new SqlConnection(connectionString);
    await connection.OpenAsync();

    await using var check = new SqlCommand("SELECT COUNT(1) FROM Users WHERE Email = @Email", connection);
    check.Parameters.AddWithValue("@Email", request.Email);
    if ((int)await check.ExecuteScalarAsync()! > 0)
    {
        return Results.Conflict(new { message = "Email đã tồn tại." });
    }

    await using var command = new SqlCommand("""
        INSERT INTO Users (FullName, Email, Password)
        VALUES (@FullName, @Email, @Password)
        """, connection);
    command.Parameters.AddWithValue("@FullName", request.Name);
    command.Parameters.AddWithValue("@Email", request.Email);
    command.Parameters.AddWithValue("@Password", request.Pass);
    await command.ExecuteNonQueryAsync();

    return Results.Ok(new { name = request.Name, email = request.Email });
});

app.MapPost("/api/login", async (LoginRequest request) =>
{
    await using var connection = new SqlConnection(connectionString);
    await connection.OpenAsync();

    await using var command = new SqlCommand("""
        SELECT TOP 1 FullName, Email
        FROM Users
        WHERE Email = @Email AND Password = @Password
        """, connection);
    command.Parameters.AddWithValue("@Email", request.Email);
    command.Parameters.AddWithValue("@Password", request.Pass);

    await using var reader = await command.ExecuteReaderAsync();
    if (!await reader.ReadAsync())
    {
        return Results.Unauthorized();
    }

    return Results.Ok(new
    {
        name = reader.GetString(0),
        email = reader.GetString(1)
    });
});

app.MapGet("/api/products", async () =>
{
    var products = new List<ProductResponse>();
    await using var connection = new SqlConnection(connectionString);
    await connection.OpenAsync();

    await using var command = new SqlCommand("""
        SELECT Id, Name, Price, ImageUrl, Badge, Sold
        FROM Products
        ORDER BY Id DESC
        """, connection);
    await using var reader = await command.ExecuteReaderAsync();
    while (await reader.ReadAsync())
    {
        products.Add(new ProductResponse(
            reader.GetInt32(0),
            reader.GetString(1),
            reader.GetInt32(2),
            reader.GetString(3),
            reader.GetString(4),
            reader.GetInt32(5)
        ));
    }

    return Results.Ok(products);
});

app.MapPost("/api/products", async (ProductRequest request) =>
{
    await using var connection = new SqlConnection(connectionString);
    await connection.OpenAsync();

    await using var command = new SqlCommand("""
        INSERT INTO Products (Name, Price, ImageUrl, Badge)
        OUTPUT INSERTED.Id
        VALUES (@Name, @Price, @ImageUrl, @Badge)
        """, connection);
    command.Parameters.AddWithValue("@Name", request.Name);
    command.Parameters.AddWithValue("@Price", request.Price);
    command.Parameters.AddWithValue("@ImageUrl", request.Image);
    command.Parameters.AddWithValue("@Badge", request.Badge);

    var id = (int)await command.ExecuteScalarAsync()!;
    return Results.Ok(new ProductResponse(id, request.Name, request.Price, request.Image, request.Badge, 0));
});

app.MapDelete("/api/products/{id:int}", async (int id) =>
{
    await using var connection = new SqlConnection(connectionString);
    await connection.OpenAsync();

    await using var command = new SqlCommand("DELETE FROM Products WHERE Id = @Id", connection);
    command.Parameters.AddWithValue("@Id", id);
    await command.ExecuteNonQueryAsync();
    return Results.NoContent();
});

app.MapGet("/api/orders", async (string? email) =>
{
    var orders = new List<OrderResponse>();
    await using var connection = new SqlConnection(connectionString);
    await connection.OpenAsync();

    await using var command = new SqlCommand("""
        SELECT o.Id, o.OrderCode, o.CustomerName, o.Phone, ISNULL(o.Email, ''), o.Address,
               o.Payment, o.SubTotal, o.Shipping, o.Total, o.Status, o.CreatedAt,
               oi.ProductTitle, oi.Price, oi.ImageUrl, oi.Quantity
        FROM Orders o
        LEFT JOIN OrderItems oi ON oi.OrderId = o.Id
        WHERE (@Email IS NULL OR o.Email = @Email)
        ORDER BY o.Id DESC, oi.Id ASC
        """, connection);
    command.Parameters.Add("@Email", SqlDbType.NVarChar, 150).Value = string.IsNullOrWhiteSpace(email) ? DBNull.Value : email;
    await using var reader = await command.ExecuteReaderAsync();

    var map = new Dictionary<int, OrderResponse>();
    while (await reader.ReadAsync())
    {
        var id = reader.GetInt32(0);
        if (!map.TryGetValue(id, out var order))
        {
            order = new OrderResponse(
                id,
                reader.GetString(1),
                reader.GetDateTime(11).ToString("dd/MM/yyyy HH:mm:ss"),
                reader.GetString(2),
                reader.GetString(3),
                reader.GetString(4),
                reader.GetString(5),
                reader.GetString(6),
                reader.GetInt32(7),
                reader.GetInt32(8),
                reader.GetInt32(9),
                reader.GetString(10),
                []
            );
            map[id] = order;
            orders.Add(order);
        }

        if (!reader.IsDBNull(12))
        {
            order.Items.Add(new OrderItemResponse(
                reader.GetString(12),
                reader.GetInt32(13),
                reader.GetString(14),
                reader.GetInt32(15)
            ));
        }
    }

    return Results.Ok(orders);
});

app.MapPost("/api/orders", async (OrderRequest request) =>
{
    await using var connection = new SqlConnection(connectionString);
    await connection.OpenAsync();
    await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync();

    try
    {
        await using var orderCommand = new SqlCommand("""
            INSERT INTO Orders (OrderCode, CustomerName, Phone, Email, Address, Payment, SubTotal, Shipping, Total, Status)
            OUTPUT INSERTED.Id
            VALUES (@OrderCode, @CustomerName, @Phone, @Email, @Address, @Payment, @SubTotal, @Shipping, @Total, @Status)
            """, connection, transaction);
        orderCommand.Parameters.AddWithValue("@OrderCode", request.Id);
        orderCommand.Parameters.AddWithValue("@CustomerName", request.CustomerName);
        orderCommand.Parameters.AddWithValue("@Phone", request.Phone);
        orderCommand.Parameters.AddWithValue("@Email", string.IsNullOrWhiteSpace(request.Email) ? DBNull.Value : request.Email);
        orderCommand.Parameters.AddWithValue("@Address", request.Address);
        orderCommand.Parameters.AddWithValue("@Payment", request.Payment);
        orderCommand.Parameters.AddWithValue("@SubTotal", request.SubTotal);
        orderCommand.Parameters.AddWithValue("@Shipping", request.Shipping);
        orderCommand.Parameters.AddWithValue("@Total", request.Total);
        orderCommand.Parameters.AddWithValue("@Status", request.Status);

        var orderId = (int)await orderCommand.ExecuteScalarAsync();

        foreach (var item in request.Items)
        {
            await using var itemCommand = new SqlCommand("""
                INSERT INTO OrderItems (OrderId, ProductTitle, Price, ImageUrl, Quantity)
                VALUES (@OrderId, @ProductTitle, @Price, @ImageUrl, @Quantity)
                """, connection, transaction);
            itemCommand.Parameters.AddWithValue("@OrderId", orderId);
            itemCommand.Parameters.AddWithValue("@ProductTitle", item.Title);
            itemCommand.Parameters.AddWithValue("@Price", item.Price);
            itemCommand.Parameters.AddWithValue("@ImageUrl", item.Img);
            itemCommand.Parameters.AddWithValue("@Quantity", item.Quantity);
            await itemCommand.ExecuteNonQueryAsync();
        }

        await transaction.CommitAsync();
        return Results.Ok(new { id = request.Id });
    }
    catch
    {
        await transaction.RollbackAsync();
        throw;
    }
});

app.MapPatch("/api/orders/{orderCode}/status", async (string orderCode, StatusRequest request) =>
{
    await using var connection = new SqlConnection(connectionString);
    await connection.OpenAsync();

    await using var command = new SqlCommand("UPDATE Orders SET Status = @Status WHERE OrderCode = @OrderCode", connection);
    command.Parameters.AddWithValue("@Status", request.Status);
    command.Parameters.AddWithValue("@OrderCode", orderCode);
    await command.ExecuteNonQueryAsync();
    return Results.NoContent();
});

app.MapDelete("/api/orders/{orderCode}", async (string orderCode) =>
{
    await using var connection = new SqlConnection(connectionString);
    await connection.OpenAsync();

    await using var command = new SqlCommand("DELETE FROM Orders WHERE OrderCode = @OrderCode", connection);
    command.Parameters.AddWithValue("@OrderCode", orderCode);
    await command.ExecuteNonQueryAsync();
    return Results.NoContent();
});

app.Run();

static async Task EnsureDatabaseAsync(string connectionString)
{
    var builder = new SqlConnectionStringBuilder(connectionString);
    var databaseName = builder.InitialCatalog;
    builder.InitialCatalog = "master";

    await using (var masterConnection = new SqlConnection(builder.ConnectionString))
    {
        await masterConnection.OpenAsync();
        await using var createDbCommand = new SqlCommand($"""
            IF DB_ID(N'{databaseName.Replace("'", "''")}') IS NULL
            BEGIN
                CREATE DATABASE [{databaseName.Replace("]", "]]")}]
            END
            """, masterConnection);
        await createDbCommand.ExecuteNonQueryAsync();
    }

    await using var connection = new SqlConnection(connectionString);
    await connection.OpenAsync();
    await using var command = new SqlCommand("""
        IF OBJECT_ID('Users', 'U') IS NULL
        BEGIN
            CREATE TABLE Users (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                FullName NVARCHAR(100) NOT NULL,
                Email NVARCHAR(150) NOT NULL UNIQUE,
                Password NVARCHAR(100) NOT NULL,
                CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
            )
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
            )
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
            )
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
            )
        END
        """, connection);
    await command.ExecuteNonQueryAsync();
}

record RegisterRequest(string Name, string Email, string Pass);
record LoginRequest(string Email, string Pass);
record ProductRequest(string Name, int Price, string Image, string Badge);
record ProductResponse(int Id, string Name, int Price, string Image, string Badge, int Sold);
record CartItemRequest(string Title, int Price, string Img, int Quantity);
record OrderRequest(string Id, string CustomerName, string Phone, string Email, string Address, string Payment, List<CartItemRequest> Items, int SubTotal, int Shipping, int Total, string Status);
record OrderItemResponse(string Title, int Price, string Img, int Quantity);
record OrderResponse(int DbId, string Id, string CreatedAt, string CustomerName, string Phone, string Email, string Address, string Payment, int SubTotal, int Shipping, int Total, string Status, List<OrderItemResponse> Items);
record LoginRequestBody(string Email, string Pass);
record StatusRequest(string Status);
