
// =====================================
// 1. KONFIGURASI SUPABASE
// =====================================

const SUPABASE_URL = "https://csuaoxvcvkhogzuozpos.supabase.co";

const SUPABASE_KEY = "sb_publishable_LLQrXrxMBKHlSuscu9_PBQ_TGJWw6z1";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// =====================================
// 2. ELEMENT LOGIN DAN REGISTER
// =====================================

let isLogin = true;

const authForm = document.getElementById("auth-form");
const authTitle = document.getElementById("auth-title");
const authDescription = document.getElementById("auth-description");
const authSubmit = document.getElementById("auth-submit");
const authMessage = document.getElementById("auth-message");
const switchAuth = document.getElementById("switch-auth");
const switchText = document.getElementById("switch-text");

// =====================================
// 3. GANTI LOGIN DAN REGISTER
// =====================================

switchAuth.addEventListener("click", function () {
    isLogin = !isLogin;

    authMessage.innerText = "";

    if (isLogin) {
        authTitle.innerText = "Login";
        authDescription.innerText = "Silakan masuk ke akun Anda";
        authSubmit.innerText = "Login";
        switchText.innerText = "Belum punya akun?";
        switchAuth.innerText = "Daftar sekarang";
    } else {
        authTitle.innerText = "Register";
        authDescription.innerText = "Buat akun Sweet Cake Anda";
        authSubmit.innerText = "Daftar";
        switchText.innerText = "Sudah punya akun?";
        switchAuth.innerText = "Login sekarang";
    }
});

// =====================================
// 4. PROSES LOGIN DAN REGISTER
// =====================================

authForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!email || !password) {
        showAuthMessage("Email dan password wajib diisi.");
        return;
    }

    authSubmit.disabled = true;
    authSubmit.innerText = "Memproses...";

    showAuthMessage("");

    try {
        if (isLogin) {

            // LOGIN EMAIL PASSWORD
            const { data, error } =
                await supabaseClient.auth.signInWithPassword({
                    email: email,
                    password: password
                });

            if (error) throw error;

            showAuthMessage("Login berhasil!");

        } else {

            // REGISTER AKUN BARU
            const { data, error } =
                await supabaseClient.auth.signUp({
                    email: email,
                    password: password
                });

            if (error) throw error;

            if (data.session) {
                showAuthMessage("Pendaftaran berhasil!");
            } else {
                showAuthMessage(
                    "Pendaftaran berhasil! Silakan cek email untuk konfirmasi akun sebelum login."
                );
            }
        }

    } catch (error) {
        showAuthMessage("Gagal: " + error.message);
    } finally {
        authSubmit.disabled = false;
        authSubmit.innerText = isLogin ? "Login" : "Daftar";
    }
});

// =====================================
// 5. PESAN LOGIN DAN REGISTER
// =====================================

function showAuthMessage(message) {
    authMessage.innerText = message;
}

// =====================================
// 6. MENGATUR STATUS LOGIN
// =====================================

function updateAuthUI(session) {
    const authContainer = document.getElementById("auth-container");
    const appContent = document.getElementById("app-content");
    const userEmail = document.getElementById("user-email");

    if (session && session.user) {

        authContainer.hidden = true;
        appContent.hidden = false;

        userEmail.innerText = session.user.email;

        displayProducts();
        updateCart();

    } else {

        authContainer.hidden = false;
        appContent.hidden = true;

        userEmail.innerText = "";
    }
}

// =====================================
// 7. MENDENGARKAN STATUS AUTH SUPABASE
// =====================================

supabaseClient.auth.onAuthStateChange((event, session) => {
    updateAuthUI(session);
});

// =====================================
// 8. LOGOUT
// =====================================

async function logout() {
    const confirmLogout = confirm(
        "Apakah Anda yakin ingin keluar?"
    );

    if (!confirmLogout) return;

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert("Gagal logout: " + error.message);
        return;
    }

    cart = [];
    updateCart();

    alert("Anda berhasil logout.");
}

// =====================================
// 9. DATA PRODUK CAKE
// =====================================

const products = [
    {
        id: 1,
        name: "Chocolate Cake",
        price: 85000,
        image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600"
    },
    {
        id: 2,
        name: "Strawberry Cake",
        price: 95000,
        image: "https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=600"
    },
    {
        id: 3,
        name: "Cheese Cake",
        price: 75000,
        image: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=600"
    },
    {
        id: 4,
        name: "Birthday Cake",
        price: 150000,
        image: "https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?w=600"
    },
    {
        id: 5,
        name: "Cupcake",
        price: 45000,
        image: "https://images.unsplash.com/photo-1486427944299-d1955d23e34d?w=600"
    },
    {
        id: 6,
        name: "Red Velvet Cake",
        price: 100000,
        image: "https://images.unsplash.com/photo-1586788680434-30d324b2d46f?w=600"
    }
];

// =====================================
// 10. KERANJANG BELANJA
// =====================================

let cart = [];

// FORMAT HARGA RUPIAH
function formatRupiah(number) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(number);
}

// MENAMPILKAN PRODUK
function displayProducts() {
    const productList = document.getElementById("product-list");

    productList.innerHTML = products.map(product => `
        <div class="product-card">
            <img src="${product.image}" alt="${product.name}">
            <div class="product-info">
                <h3>${product.name}</h3>
                <p class="price">${formatRupiah(product.price)}</p>
                <button class="add-btn"
                    onclick="addToCart(${product.id})">
                    + Tambah ke Keranjang
                </button>
            </div>
        </div>
    `).join("");
}

// MENAMBAHKAN PRODUK
function addToCart(id) {
    const product = products.find(item => item.id === id);

    const existingProduct = cart.find(item => item.id === id);

    if (existingProduct) {
        existingProduct.quantity++;
    } else {
        cart.push({
            ...product,
            quantity: 1
        });
    }

    updateCart();

    alert(product.name + " berhasil ditambahkan!");
}

// MENAMPILKAN KERANJANG
function updateCart() {
    const cartItems = document.getElementById("cart-items");
    const cartCount = document.getElementById("cart-count");
    const cartTotal = document.getElementById("cart-total");

    let total = 0;
    let count = 0;

    if (cart.length === 0) {
        cartItems.innerHTML =
            '<p class="empty">Keranjang masih kosong.</p>';
    } else {
        cartItems.innerHTML = cart.map(item => {
            total += item.price * item.quantity;
            count += item.quantity;

            return `
                <div class="cart-item">
                    <div>
                        <h4>${item.name}</h4>
                        <p>${formatRupiah(item.price)}</p>
                        <p>Jumlah: ${item.quantity}</p>
                    </div>

                    <button class="remove-btn"
                        onclick="removeFromCart(${item.id})">
                        Hapus
                    </button>
                </div>
            `;
        }).join("");
    }

    cartCount.innerText = count;
    cartTotal.innerText = formatRupiah(total);
}

// MENGHAPUS PRODUK
function removeFromCart(id) {
    const product = cart.find(item => item.id === id);

    if (product) {
        product.quantity--;

        if (product.quantity <= 0) {
            cart = cart.filter(item => item.id !== id);
        }
    }

    updateCart();
}

// MEMBUKA KERANJANG
function toggleCart() {
    document.getElementById("cart-panel")
        .classList.toggle("active");
}

// CHECKOUT
let isCheckingOut = false;

async function checkout() {
    if (isCheckingOut) return;

    if (cart.length === 0) {
        alert("Keranjang belanja masih kosong!");
        return;
    }

    let total = 0;
    let orderDetails = "";

    cart.forEach(item => {
        const subtotal = item.price * item.quantity;

        
        total += subtotal;
        orderDetails +=
            item.name + " x " + item.quantity +
            " = " + formatRupiah(subtotal) + "\n";
    });

    const confirmOrder = confirm(
        "DETAIL PESANAN:\n\n" +
        orderDetails +
        "\nTotal: " + formatRupiah(total) +
        "\n\nApakah Anda yakin ingin checkout?"
    );

    if (confirmOrder) {
        const checkoutButton = document.querySelector(".checkout-btn");
        isCheckingOut = true;
        checkoutButton.disabled = true;
        checkoutButton.innerText = "Menyimpan...";

        try {
            const { data: { user }, error: userError } =
                await supabaseClient.auth.getUser();

            if (userError) throw userError;
            if (!user) throw new Error("Silakan login kembali sebelum checkout.");

            const { error } = await supabaseClient.rpc("checkout_penjualan", {
                p_items: cart.map(item => ({
                    product_id: item.id,
                    quantity: item.quantity
                }))
            });

            if (error) throw error;

            alert("Pesanan berhasil disimpan. Terima kasih telah berbelanja di Sweet Cake!");
            cart = [];
            updateCart();
            toggleCart();
        } catch (error) {
            alert("Pesanan gagal disimpan: " + error.message);
        } finally {
            isCheckingOut = false;
            checkoutButton.disabled = false;
            checkoutButton.innerText = "Checkout";
        }
    }
}
