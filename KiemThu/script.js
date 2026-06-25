const API_BASE_URL = 'http://localhost:5000/api';

async function apiRequest(path, options = {}) {
    const response = await fetch(API_BASE_URL + path, {
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        ...options
    });

    if (!response.ok) {
        throw new Error('API request failed: ' + response.status);
    }

    if (response.status === 204) return null;
    return response.json();
}

// =========================================================
// PHẦN 1: CHỨC NĂNG GIAO DIỆN (BỘ LỌC & TÌM KIẾM SẢN PHẨM)
// =========================================================

// 1. Chức năng Chọn Kích cỡ (Size) trong Sidebar
const sizeButtons = document.querySelectorAll('.size-btn');
sizeButtons.forEach(button => {
    button.addEventListener('click', function() {
        // Có thể chọn nhiều size cùng lúc (Toggle active)
        this.classList.toggle('active');
    });
});

// 2. Chức năng Nút "Xóa lọc"
function clearFilters() {
    // Xóa active ở các nút size
    sizeButtons.forEach(btn => btn.classList.remove('active'));
    
    // Xóa trắng input giá
    const priceInputs = document.querySelectorAll('.price-input input');
    priceInputs.forEach(input => input.value = '');
    
    // Bỏ check các checkbox
    const checkboxes = document.querySelectorAll('.filter-group input[type="checkbox"]');
    checkboxes.forEach(cb => cb.checked = false);

    document.querySelectorAll('.product-card').forEach(product => {
        product.style.display = 'block';
    });

    alert("Đã xóa toàn bộ bộ lọc!");
}

// 3. Chức năng Nút "Áp dụng bộ lọc"
function applyFilter() {
    let activeSizes = [];
    document.querySelectorAll('.size-btn.active').forEach(btn => {
        activeSizes.push(btn.innerText);
    });

    const priceInputs = document.querySelectorAll('.price-input input');
    const minPrice = priceInputs[0] && priceInputs[0].value ? parseInt(priceInputs[0].value) : 0;
    const maxPrice = priceInputs[1] && priceInputs[1].value ? parseInt(priceInputs[1].value) : Infinity;
    const statusCheckboxes = document.querySelectorAll('.filter-group input[type="checkbox"]');
    const newOnly = statusCheckboxes[0]?.checked;
    const saleOnly = statusCheckboxes[1]?.checked;
    const products = document.querySelectorAll('.product-card');
    let visibleCount = 0;

    products.forEach(product => {
        const price = getProductPrice(product);
        const isNew = product.querySelector('.badge-new') !== null;
        const isSale = product.querySelector('.badge-sale, .badge-discount') !== null;
        const matchPrice = price >= minPrice && price <= maxPrice;
        const matchNew = !newOnly || isNew;
        const matchSale = !saleOnly || isSale;

        if (matchPrice && matchNew && matchSale) {
            product.style.display = 'block';
            visibleCount++;
        } else {
            product.style.display = 'none';
        }
    });

    alert(`Đã áp dụng bộ lọc. Tìm thấy ${visibleCount} sản phẩm phù hợp.`);
}

// 4. Chức năng Tìm kiếm cơ bản
function searchProduct() {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput) return; // Bỏ qua nếu đang ở trang không có thanh tìm kiếm (như trang Login)

    const keyword = searchInput.value.toLowerCase();
    
    if (keyword.trim() === "") {
        alert("Vui lòng nhập tên sản phẩm bạn muốn tìm!");
        return;
    }

    let found = false;
    const products = document.querySelectorAll('.product-card');
    
    products.forEach(product => {
        const title = product.querySelector('.product-title').innerText.toLowerCase();
        if (title.includes(keyword)) {
            product.style.display = 'block';
            found = true;
        } else {
            product.style.display = 'none';
        }
    });

    if (!found) {
        alert("Không tìm thấy sản phẩm nào phù hợp với từ khóa: " + keyword);
        products.forEach(p => p.style.display = 'block'); // Hiện lại toàn bộ nếu không tìm thấy
        searchInput.value = "";
    }
}


// =========================================================
// PHẦN 2: HỆ THỐNG TÀI KHOẢN (ĐĂNG KÝ / ĐĂNG NHẬP / ĐĂNG XUẤT)
// =========================================================

// 5. Hàm Đăng Ký
async function registerUser(event) {
    event.preventDefault(); // Ngăn trang bị tải lại khi bấm submit form
    const name = document.getElementById('regName').value;
    const email = document.getElementById('regEmail').value;
    const pass = document.getElementById('regPass').value;

    try {
        const user = await apiRequest('/register', {
            method: 'POST',
            body: JSON.stringify({ name, email, pass })
        });
        localStorage.setItem('myShoesUser', JSON.stringify({ ...user, pass }));
    } catch (error) {
        const user = { name: name, email: email, pass: pass };
        localStorage.setItem('myShoesUser', JSON.stringify(user));
    }
    
    alert('🎉 Đăng ký thành công! Đang chuyển hướng đến trang Đăng nhập...');
    window.location.href = 'login.html';
}

// 6. Hàm Đăng Nhập
async function loginUser(event) {
    event.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const pass = document.getElementById('loginPass').value;

    try {
        const user = await apiRequest('/login', {
            method: 'POST',
            body: JSON.stringify({ email, pass })
        });

        localStorage.setItem('myShoesUser', JSON.stringify({ ...user, pass }));
        localStorage.setItem('isLoggedIn', 'true');
        alert('🔓 Đăng nhập thành công! Chào mừng ' + user.name);
        window.location.href = 'index.html'; // Về trang chủ
    } catch (error) {
        const savedUser = JSON.parse(localStorage.getItem('myShoesUser'));

        if (savedUser && savedUser.email === email && savedUser.pass === pass) {
            localStorage.setItem('isLoggedIn', 'true');
            alert('🔓 Đăng nhập thành công! Chào mừng ' + savedUser.name);
            window.location.href = 'index.html';
        } else {
            alert('❌ Sai Email hoặc Mật khẩu. Vui lòng thử lại!');
        }
    }
}

// 7. Hàm Đăng Xuất
function logoutUser() {
    localStorage.removeItem('isLoggedIn'); // Xóa cờ trạng thái đăng nhập
    alert('Đã đăng xuất tài khoản!');
    window.location.reload(); // Tải lại trang hiện tại
}

function prefillCheckoutForm() {
    const form = document.getElementById('checkoutForm');
    if (!form) return;

    const savedUser = JSON.parse(localStorage.getItem('myShoesUser'));
    if (!savedUser) return;

    const inputs = form.querySelectorAll('input');
    if (inputs[0] && !inputs[0].value) inputs[0].value = savedUser.name || '';
    if (inputs[2] && !inputs[2].value) inputs[2].value = savedUser.email || '';
}


// =========================================================
// PHẦN 3: KIỂM TRA TRẠNG THÁI KHI VỪA TẢI TRANG XONG
// =========================================================

document.addEventListener('DOMContentLoaded', () => {
    // Đọc trạng thái từ bộ nhớ
    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    const savedUser = JSON.parse(localStorage.getItem('myShoesUser'));
    
    // Tìm khu vực chứa chữ "Tài khoản" trên Header
    const accountAction = document.getElementById('account-box');

    if (accountAction) {
        if (isLoggedIn && savedUser) {
            // Đã đăng nhập: Hiện tên User và nút Đăng xuất
            accountAction.innerHTML = `
                <a href="taikhoan.html" style="color: #fca311; font-weight: bold; text-decoration: none;">👤 Chào, ${savedUser.name}</a>
                <span onclick="logoutUser()" style="color: #ff4747; margin-left: 15px; cursor: pointer; font-weight: bold;">Đăng xuất</span>
            `;
        } else {
            // Chưa đăng nhập: Hiện link dẫn sang trang Đăng nhập
            accountAction.innerHTML = `
                <a href="login.html" style="color: white; text-decoration: none; display: flex; align-items: center; gap: 5px; font-weight: bold;">
                    👤 Đăng nhập / Đăng ký
                </a>
            `;
        }
    }

    renderAccountPage();
    renderAdminOrders();
    prefillCheckoutForm();
});

// =========================================================
// PHẦN 4: XỬ LÝ TRANG LIÊN HỆ
// =========================================================
function submitContact(event) {
    event.preventDefault(); // Ngăn load lại trang
    const name = document.getElementById('contactName').value;
    
    alert(`Cảm ơn ${name}! \nTin nhắn của bạn đã được gửi đến hệ thống MyShoes. Chúng tôi sẽ phản hồi lại qua Email/SĐT sớm nhất.`);
    
    // Xóa trắng form sau khi gửi
    document.getElementById('contactForm').reset();
}
// =========================================================
// PHẦN 5: XỬ LÝ TRANG TIN TỨC (LỌC BÀI VIẾT & TÌM KIẾM)
// =========================================================

document.addEventListener('DOMContentLoaded', () => {
    // 1. Tính năng Click vào Category Tag để lọc bài viết
    const categoryTags = document.querySelectorAll('.news-category');
    const articles = document.querySelectorAll('article'); // Lấy tất cả bài viết

    categoryTags.forEach(tag => {
        tag.style.cursor = 'pointer'; // Biến con trỏ thành hình bàn tay để báo hiệu có thể click
        
        tag.addEventListener('click', function(e) {
            e.preventDefault();
            const selectedCategory = this.innerText.trim().toLowerCase();
            
            // Nếu bấm vào nút "SỰ KIỆN HOT", ta có thể muốn xem tất cả
            if (selectedCategory.includes('hot')) {
                articles.forEach(article => article.style.display = 'flex');
                return;
            }

            // Lọc các bài viết
            articles.forEach(article => {
                const articleCatElement = article.querySelector('.news-category');
                if (articleCatElement) {
                    const articleCat = articleCatElement.innerText.trim().toLowerCase();
                    if (articleCat === selectedCategory) {
                        article.style.display = 'flex';
                    } else {
                        article.style.display = 'none';
                    }
                }
            });
        });
    });

    // 2. Nâng cấp thanh tìm kiếm để hỗ trợ tìm cả Bài Viết (Trang Tin Tức)
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        // Ghi đè lại phím Enter để kiểm tra xem đang ở trang nào
        searchInput.addEventListener('keypress', function(event) {
            if (event.key === 'Enter') {
                const keyword = searchInput.value.toLowerCase().trim();
                if (keyword === "") return alert("Vui lòng nhập từ khóa!");

                // Kiểm tra xem trang hiện tại có class .news-card không (tức là đang ở trang Tin tức)
                const isNewsPage = document.querySelector('.news-card') !== null;

                if (isNewsPage) {
                    // LÔ-GIC TÌM KIẾM BÀI VIẾT
                    let found = false;
                    articles.forEach(article => {
                        const titleElement = article.querySelector('h2, h3');
                        if (titleElement) {
                            const title = titleElement.innerText.toLowerCase();
                            if (title.includes(keyword)) {
                                article.style.display = 'flex';
                                found = true;
                            } else {
                                article.style.display = 'none';
                            }
                        }
                    });

                    if (!found) {
                        alert("Không tìm thấy bài viết nào chứa từ khóa: " + keyword);
                        articles.forEach(a => a.style.display = 'flex'); // Hiện lại tất cả
                        searchInput.value = "";
                    }
                } else {
                    // Nếu không phải trang tin tức, gọi lại hàm tìm kiếm Sản phẩm cũ
                    searchProduct();
                }
            }
        });
    }
});
// =========================================================
// PHẦN 6: HỆ THỐNG GIỎ HÀNG VÀ THANH TOÁN
// =========================================================

document.addEventListener('DOMContentLoaded', async () => {
    await renderCustomProducts();

    // 1. TỰ ĐỘNG THÊM NÚT "MUA NGAY" VÀO TẤT CẢ SẢN PHẨM HIỆN CÓ
    const products = document.querySelectorAll('.product-card');
    
    products.forEach(product => {
        // Tránh thêm nút ở trang Tin tức (vì tin tức dùng chung class card thỉnh thoảng)
        if(!product.querySelector('.product-price')) return;

        // Tạo nút bấm
        const buyBtn = document.createElement('button');
        buyBtn.innerHTML = '🛒 Mua ngay';
        buyBtn.style.cssText = 'width: 100%; background-color: var(--primary-blue); color: white; border: none; padding: 10px; border-radius: 6px; margin-top: 15px; cursor: pointer; font-weight: bold; transition: 0.3s;';
        
        // Hiệu ứng hover cho nút
        buyBtn.onmouseover = () => buyBtn.style.backgroundColor = '#d70018';
        buyBtn.onmouseleave = () => buyBtn.style.backgroundColor = 'var(--primary-blue)';

        // Xử lý khi bấm nút "Mua ngay"
        buyBtn.addEventListener('click', function(e) {
            e.stopPropagation(); // Không cho click lan ra ngoài thẻ sản phẩm

            // Lấy thông tin đôi giày
            const title = product.querySelector('.product-title').innerText;
            const img = product.querySelector('.product-img').src;
            
            const price = getProductPrice(product);

            // Lấy giỏ hàng từ bộ nhớ (nếu trống thì tạo mảng mới)
            let cart = JSON.parse(localStorage.getItem('myCart')) || [];
            
            const existingItem = cart.find(item => item.title === title);
            if (existingItem) {
                existingItem.quantity = (existingItem.quantity || 1) + 1;
            } else {
                cart.push({ title, price, img, quantity: 1 });
            }
            localStorage.setItem('myCart', JSON.stringify(cart));
            updateCartCount();

            alert('Đã thêm "' + title + '" vào giỏ hàng!\nHãy bấm vào "Giỏ hàng" trên góc phải để thanh toán.');
        });

        // Gắn nút vào cuối thẻ sản phẩm
        product.appendChild(buyBtn);

        product.addEventListener('click', () => showProductDetail(product));
    });

    setupProductSorting();
    updateCartCount();

    // 2. RENDER GIỎ HÀNG (Chỉ chạy khi đang ở trang Thanh Toán)
    const cartItemsList = document.getElementById('cartItemsList');
    if(cartItemsList) {
        renderCart();
    }
});

function setupProductSorting() {
    const sortSelect = document.querySelector('.sort-by select');
    const productList = document.getElementById('productList');
    if (!sortSelect || !productList) return;

    sortSelect.addEventListener('change', () => {
        const products = Array.from(productList.querySelectorAll('.product-card'));
        const selected = sortSelect.value.toLowerCase();

        products.sort((a, b) => {
            if (selected.includes('tăng')) return getProductPrice(a) - getProductPrice(b);
            if (selected.includes('giảm')) return getProductPrice(b) - getProductPrice(a);
            return 0;
        });

        products.forEach(product => productList.appendChild(product));
    });
}

function showProductDetail(product) {
    const title = product.querySelector('.product-title')?.innerText || 'Sản phẩm';
    const img = product.querySelector('.product-img')?.src || '';
    const price = product.querySelector('.product-price')?.innerHTML || '';
    const rating = product.querySelector('.product-rating')?.innerText || '';

    let modal = document.getElementById('productDetailModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'productDetailModal';
        modal.className = 'product-modal';
        document.body.appendChild(modal);
    }

    modal.innerHTML = `
        <div class="product-modal-content">
            <button class="product-modal-close" onclick="closeProductDetail()">×</button>
            <img src="${img}" alt="${title}">
            <div class="product-modal-info">
                <h2>${title}</h2>
                <div class="product-modal-price">${price}</div>
                <p>${rating}</p>
                <p>Sản phẩm chính hãng MyShoes, phù hợp đi học, đi làm và vận động hằng ngày.</p>
                <button class="btn-checkout" id="detailAddCartBtn">THÊM VÀO GIỎ</button>
            </div>
        </div>
    `;
    document.getElementById('detailAddCartBtn').addEventListener('click', () => addProductFromDetail(title));
    modal.classList.add('active');
}

function closeProductDetail() {
    const modal = document.getElementById('productDetailModal');
    if (modal) modal.classList.remove('active');
}

function addProductFromDetail(title) {
    const product = Array.from(document.querySelectorAll('.product-card')).find(card => {
        return card.querySelector('.product-title')?.innerText === title;
    });
    if (!product) return;

    const img = product.querySelector('.product-img').src;
    const price = getProductPrice(product);
    const cart = JSON.parse(localStorage.getItem('myCart')) || [];
    const existingItem = cart.find(item => item.title === title);
    if (existingItem) {
        existingItem.quantity = (existingItem.quantity || 1) + 1;
    } else {
        cart.push({ title, price, img, quantity: 1 });
    }
    localStorage.setItem('myCart', JSON.stringify(cart));
    updateCartCount();
    closeProductDetail();
    alert('Đã thêm "' + title + '" vào giỏ hàng!');
}

function updateCartCount() {
    const cart = JSON.parse(localStorage.getItem('myCart')) || [];
    const count = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
    document.querySelectorAll('.header-link').forEach(link => {
        if (link.innerText.includes('Giỏ hàng')) {
            link.innerText = `🛒 Giỏ hàng (${count})`;
        }
    });
}

// Hàm hiển thị sản phẩm và tính tiền
function renderCart() {
    let cart = JSON.parse(localStorage.getItem('myCart')) || [];
    const cartItemsList = document.getElementById('cartItemsList');
    const subTotalEl = document.getElementById('subTotal');
    const finalTotalEl = document.getElementById('finalTotal');

    if(cart.length === 0) {
        cartItemsList.innerHTML = '<p style="text-align:center; color:#888;">Giỏ hàng của bạn đang trống.</p>';
        subTotalEl.innerText = '0₫';
        finalTotalEl.innerText = '0₫';
        return;
    }

    let html = '';
    let total = 0;
    
    // In từng món hàng ra HTML
    cart.forEach((item, index) => {
        const quantity = item.quantity || 1;
        total += item.price * quantity;
        html += `
        <div class="cart-item">
            <div class="cart-item-info">
                <img src="${item.img}" class="cart-item-img">
                <div>
                    <div class="cart-item-name">${item.title}</div>
                    <div class="cart-item-price">${item.price.toLocaleString('vi-VN')}₫</div>
                    <div class="cart-qty">
                        <button type="button" onclick="changeCartQuantity(${index}, -1)">-</button>
                        <span>${quantity}</span>
                        <button type="button" onclick="changeCartQuantity(${index}, 1)">+</button>
                    </div>
                </div>
            </div>
            <span class="remove-btn" onclick="removeCartItem(${index})" title="Xóa sản phẩm">×</span>
        </div>
        `;
    });

    cartItemsList.innerHTML = html;
    subTotalEl.innerText = total.toLocaleString('vi-VN') + '₫';
    
    // Phí ship 30k
    finalTotalEl.innerText = (total + 30000).toLocaleString('vi-VN') + '₫';
}

// Hàm Xóa 1 sản phẩm khỏi giỏ
function removeCartItem(index) {
    let cart = JSON.parse(localStorage.getItem('myCart')) || [];
    cart.splice(index, 1); // Cắt bỏ phần tử
    localStorage.setItem('myCart', JSON.stringify(cart));
    updateCartCount();
    renderCart(); // Cập nhật lại giao diện ngay lập tức
}

function changeCartQuantity(index, amount) {
    const cart = JSON.parse(localStorage.getItem('myCart')) || [];
    if (!cart[index]) return;

    cart[index].quantity = (cart[index].quantity || 1) + amount;
    if (cart[index].quantity <= 0) {
        cart.splice(index, 1);
    }

    localStorage.setItem('myCart', JSON.stringify(cart));
    updateCartCount();
    renderCart();
}

// Hàm Xác nhận đặt hàng
async function completeOrder(event) {
    event.preventDefault();
    let cart = JSON.parse(localStorage.getItem('myCart')) || [];
    
    if(cart.length === 0) {
        alert("Giỏ hàng của bạn đang trống! Vui lòng chọn mua sản phẩm trước.");
        window.location.href = 'index.html';
        return;
    }

    const form = document.getElementById('checkoutForm');
    const inputs = form ? form.querySelectorAll('input') : [];
    const paymentSelect = form ? form.querySelector('select') : null;
    const savedUser = JSON.parse(localStorage.getItem('myShoesUser'));
    const subTotal = cart.reduce((sum, item) => sum + item.price * (item.quantity || 1), 0);
    const orderId = "MS" + Math.floor(100000 + Math.random() * 900000);
    const order = {
        id: orderId,
        createdAt: new Date().toLocaleString('vi-VN'),
        customerName: inputs[0] ? inputs[0].value.trim() : '',
        phone: inputs[1] ? inputs[1].value.trim() : '',
        email: inputs[2] && inputs[2].value.trim() ? inputs[2].value.trim() : (savedUser?.email || ''),
        address: inputs[3] ? inputs[3].value.trim() : '',
        payment: paymentSelect ? paymentSelect.options[paymentSelect.selectedIndex].text : '',
        items: cart,
        subTotal: subTotal,
        shipping: 30000,
        total: subTotal + 30000,
        status: 'Chờ xác nhận'
    };

    const orders = JSON.parse(localStorage.getItem('myOrders')) || [];
    orders.unshift(order);
    localStorage.setItem('myOrders', JSON.stringify(orders));

    try {
        await apiRequest('/orders', {
            method: 'POST',
            body: JSON.stringify(order)
        });
    } catch (error) {}

    // Đặt hàng thành công
    alert(`🎉 ĐẶT HÀNG THÀNH CÔNG!\n\nMã đơn hàng của bạn là: #${orderId}\nChúng tôi sẽ sớm liên hệ qua SĐT để xác nhận đơn hàng.\nCảm ơn bạn đã mua sắm tại MyShoes!`);
    
    // Xóa trắng giỏ hàng và về trang chủ
    localStorage.removeItem('myCart');
    window.location.href = 'index.html';
}

function getProductPrice(product) {
    const priceEl = product.querySelector('.product-price');
    if (!priceEl) return 0;
    const priceText = priceEl.innerText.split('₫')[0].replace(/\./g, '').replace(/[^\d]/g, '');
    return parseInt(priceText) || 0;
}

async function renderAccountPage() {
    const profileBox = document.getElementById('profileBox');
    const orderHistory = document.getElementById('orderHistory');
    if (!profileBox && !orderHistory) return;

    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    const savedUser = JSON.parse(localStorage.getItem('myShoesUser'));

    if (!isLoggedIn || !savedUser) {
        if (profileBox) {
            profileBox.innerHTML = '<p>Bạn cần đăng nhập để xem thông tin tài khoản.</p><a class="btn-link" href="login.html">Đăng nhập ngay</a>';
        }
        if (orderHistory) orderHistory.innerHTML = '';
        return;
    }

    if (profileBox) {
        profileBox.innerHTML = `
            <div class="info-row"><strong>Họ tên:</strong><span>${savedUser.name}</span></div>
            <div class="info-row"><strong>Email:</strong><span>${savedUser.email}</span></div>
            <button class="btn-checkout account-logout" onclick="logoutUser()">Đăng xuất</button>
        `;
    }

    if (orderHistory) {
        let orders = JSON.parse(localStorage.getItem('myOrders')) || [];
        try {
            orders = await apiRequest('/orders?email=' + encodeURIComponent(savedUser.email));
            localStorage.setItem('myOrders', JSON.stringify(orders));
        } catch (error) {}
        if (orders.length === 0) {
            orderHistory.innerHTML = '<p style="color:#777;">Bạn chưa có đơn hàng nào.</p>';
            return;
        }
        orderHistory.innerHTML = orders.map(order => orderCardHtml(order, false)).join('');
    }
}

async function renderAdminOrders() {
    const adminOrders = document.getElementById('adminOrders');
    if (!adminOrders) return;

    let orders = JSON.parse(localStorage.getItem('myOrders')) || [];
    try {
        orders = await apiRequest('/orders');
        localStorage.setItem('myOrders', JSON.stringify(orders));
    } catch (error) {}
    if (orders.length === 0) {
        adminOrders.innerHTML = '<p style="color:#777;">Chưa có đơn hàng nào trong hệ thống.</p>';
        return;
    }

    adminOrders.innerHTML = orders.map(order => orderCardHtml(order, true)).join('');
}

function orderCardHtml(order, showActions) {
    const itemNames = order.items.map(item => `${item.title} x${item.quantity || 1}`).join(', ');
    return `
        <div class="order-card">
            <div class="order-card-head">
                <div>
                    <strong>#${order.id}</strong>
                    <span>${order.createdAt}</span>
                </div>
                <span class="order-status">${order.status}</span>
            </div>
            <div class="info-row"><strong>Khách hàng:</strong><span>${order.customerName} - ${order.phone}</span></div>
            <div class="info-row"><strong>Địa chỉ:</strong><span>${order.address}</span></div>
            <div class="info-row"><strong>Sản phẩm:</strong><span>${itemNames}</span></div>
            <div class="info-row"><strong>Thanh toán:</strong><span>${order.payment}</span></div>
            <div class="info-row"><strong>Tổng tiền:</strong><span>${order.total.toLocaleString('vi-VN')}₫</span></div>
            ${showActions ? `
                <div class="order-actions">
                    <button onclick="updateOrderStatus('${order.id}', 'Đang giao')">Đang giao</button>
                    <button onclick="updateOrderStatus('${order.id}', 'Hoàn thành')">Hoàn thành</button>
                    <button class="danger" onclick="deleteOrder('${order.id}')">Xóa</button>
                </div>
            ` : ''}
        </div>
    `;
}

async function updateOrderStatus(orderId, status) {
    const orders = JSON.parse(localStorage.getItem('myOrders')) || [];
    const nextOrders = orders.map(order => order.id === orderId ? { ...order, status } : order);
    localStorage.setItem('myOrders', JSON.stringify(nextOrders));
    try {
        await apiRequest(`/orders/${orderId}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status })
        });
    } catch (error) {}
    renderAdminOrders();
    renderAccountPage();
}

async function deleteOrder(orderId) {
    if (!confirm('Bạn chắc chắn muốn xóa đơn hàng này?')) return;
    const orders = JSON.parse(localStorage.getItem('myOrders')) || [];
    localStorage.setItem('myOrders', JSON.stringify(orders.filter(order => order.id !== orderId)));
    try {
        await apiRequest(`/orders/${orderId}`, { method: 'DELETE' });
    } catch (error) {}
    renderAdminOrders();
    renderAccountPage();
}

async function addAdminProduct(event) {
    event.preventDefault();
    const form = event.target;
    const name = form.productName.value.trim();
    const price = parseInt(form.productPrice.value);
    const image = form.productImage.value.trim();
    const badge = form.productBadge.value;

    if (!name || !price || !image) {
        alert('Vui lòng nhập đầy đủ thông tin sản phẩm.');
        return;
    }

    const fallbackProduct = {
        id: 'P' + Date.now(),
        name,
        price,
        image,
        badge,
        sold: 0
    };

    const products = JSON.parse(localStorage.getItem('customProducts')) || [];
    try {
        const savedProduct = await apiRequest('/products', {
            method: 'POST',
            body: JSON.stringify({ name, price, image, badge })
        });
        products.unshift(savedProduct);
    } catch (error) {
        products.unshift(fallbackProduct);
    }
    localStorage.setItem('customProducts', JSON.stringify(products));
    form.reset();
    await renderCustomProducts();
    alert('Đã thêm sản phẩm mới.');
}

async function renderCustomProducts() {
    let products = JSON.parse(localStorage.getItem('customProducts')) || [];
    try {
        products = await apiRequest('/products');
        localStorage.setItem('customProducts', JSON.stringify(products));
    } catch (error) {}
    const productList = document.getElementById('productList');
    const adminProductList = document.getElementById('adminProductList');

    if (productList) {
        productList.querySelectorAll('.custom-product').forEach(card => card.remove());
        products.forEach(product => {
            const card = document.createElement('div');
            card.className = 'product-card custom-product';
            card.innerHTML = `
                <div class="badges">
                    <span class="${product.badge === 'new' ? 'badge-new' : 'badge-sale'}">${product.badge === 'new' ? 'HÀNG MỚI VỀ' : 'SIÊU SALE'}</span>
                </div>
                <img src="${product.image}" alt="Giày" class="product-img">
                <h3 class="product-title">${product.name}</h3>
                <div class="product-price">${product.price.toLocaleString('vi-VN')}₫</div>
                <div class="product-rating"><span class="stars">★★★★★</span> 5.0 | Đã bán ${product.sold}</div>
            `;
            productList.prepend(card);
        });
    }

    if (adminProductList) {
        if (products.length === 0) {
            adminProductList.innerHTML = '<p style="color:#777;">Chưa có sản phẩm tự thêm.</p>';
            return;
        }

        adminProductList.innerHTML = products.map(product => `
            <div class="admin-product-row">
                <img src="${product.image}" alt="${product.name}">
                <div>
                    <strong>${product.name}</strong>
                    <span>${product.price.toLocaleString('vi-VN')}₫</span>
                </div>
                <button onclick="deleteAdminProduct('${product.id}')">Xóa</button>
            </div>
        `).join('');
    }
}

async function deleteAdminProduct(productId) {
    const products = JSON.parse(localStorage.getItem('customProducts')) || [];
    localStorage.setItem('customProducts', JSON.stringify(products.filter(product => product.id !== productId)));
    if (!String(productId).startsWith('P')) {
        try {
            await apiRequest(`/products/${productId}`, { method: 'DELETE' });
        } catch (error) {}
    }
    await renderCustomProducts();
}
