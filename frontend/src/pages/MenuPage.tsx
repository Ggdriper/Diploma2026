import { useState, useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import type { Product } from '../api/api';
import { ShoppingCart, Plus, Star, Search, Loader2, X, ChefHat, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import ProductDetailsModal from '../components/ProductDetailsModal';
import UserProfileDropdown from '../components/UserProfileDropdown';
import { productsApi } from '../api/api';

const CATEGORIES = ['Все', 'Хотдоги', 'Бургеры', 'Боксы', 'Шаурма', 'Биг Доги', 'Напитки', 'Добавки'];

export default function MenuPage() {
  const { products, productsLoading, cart, addToCart, loadProducts, currentUser } = useAppStore();

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Все');
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + i.product.price * i.quantity, 0);

  // Фильтрация продуктов по поиску и категории
  useEffect(() => {
    let result = [...products];

    // Фильтр поиска (без учёта регистра)
    if (search.trim()) {
      const searchLower = search.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(searchLower) ||
          (p.description && p.description.toLowerCase().includes(searchLower)) ||
          (p.category && p.category.toLowerCase().includes(searchLower))
      );
    }

    // Фильтр категории
    if (selectedCategory !== 'Все') {
      result = result.filter((p) => p.category === selectedCategory);
    }

    setFilteredProducts(result);
  }, [products, search, selectedCategory]);

  const handleProductClick = (product: Product) => {
    setSelectedProduct(product);
    setIsModalOpen(true);
  };

  const handleAddToCart = (product: Product, quantity: number, removedItems: string[], addedItems: string[]) => {
    // Добавить позицию с опциями — addToCart сам увеличит количество, если такие же опции уже есть
    for (let i = 0; i < quantity; i++) {
      addToCart(product, removedItems, addedItems);
    }

    // Показать уведомление с информацией о кастомизации
    let message = `Добавлено: ${product.name} x${quantity}`;
    if (removedItems.length > 0) {
      message += ` (без: ${removedItems.length})`;
    }
    if (addedItems.length > 0) {
      message += ` (+ добавки: ${addedItems.length})`;
    }
  };

  const getCartQty = (productId: string) =>
    cart.find((i) => i.product.id === productId)?.quantity ?? 0;

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Хотдоги': return '🌭';
      case 'Бургеры': return '🍔';
      case 'Боксы': return '🍱';
      case 'Шаурма': return '🥙';
      case 'Биг Доги': return '🌭';
      case 'Напитки': return '🥤';
      case 'Добавки': return '🍟';
      default: return '🍽️';
    }
  };

  const clearSearch = () => {
    setSearch('');
  };

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Главный баннер */}
      <div className="bg-gradient-to-r from-orange-600 via-red-600 to-orange-700 relative z-30">
        <div className="absolute inset-0 opacity-10"
          style={{ backgroundImage: 'radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 50%, white 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
        <div className="max-w-7xl mx-auto px-6 py-10 relative">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-orange-200 text-sm font-semibold uppercase tracking-widest mb-2">Кафе «Еда и Точка»</p>
              <h1 className="text-3xl font-bold text-white mb-1">Быстрая доставка по Владивостоку</h1>
              <p className="text-orange-100/70 text-sm">Горячая еда за 20–40 минут прямо к вашей двери</p>
            </div>
            <UserProfileDropdown />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Поиск + сводка корзины */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск блюда (без учета регистра)..."
              className="w-full bg-gray-900 border border-gray-800 rounded-xl pl-9 pr-10 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500"
            />
            {search && (
              <button
                onClick={clearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {cartCount > 0 && (
            <Link
              to="/cart"
              className="flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors shadow-lg shadow-orange-500/20"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">{cartCount} · {cartTotal.toLocaleString('ru-RU')} ₽</span>
              <span className="sm:hidden">{cartCount}</span>
            </Link>
          )}
        </div>

        {/* Фильтры категорий */}
        <div className="flex gap-2 overflow-x-auto pb-4 mb-2 scrollbar-hide">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                selectedCategory === category
                  ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20'
                  : 'bg-gray-900 border border-gray-800 text-gray-400 hover:border-gray-700 hover:text-white'
              }`}
            >
              <span>{category === 'Все' ? '🍽️' : getCategoryIcon(category)}</span>
              {category}
            </button>
          ))}
        </div>

        {/* Количество результатов */}
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-gray-500">
            {search ? `Найдено по запросу "${search}": ` : 'Показано: '}
            <span className="text-white font-medium">{filteredProducts.length}</span> блюд
          </p>
          {selectedCategory !== 'Все' && (
            <button
              onClick={() => setSelectedCategory('Все')}
              className="text-xs text-orange-400 hover:text-orange-300 flex items-center gap-1"
            >
              <X className="w-3 h-3" />
              Сбросить фильтр
            </button>
          )}
        </div>

        {/* Сетка продуктов */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredProducts.map((product) => {
            const qty = getCartQty(product.id);

            return (
              <div
                key={product.id}
                onClick={() => handleProductClick(product)}
                className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden hover:border-gray-700 transition-all group cursor-pointer"
              >
                {/* Изображение */}
                <div className="relative h-44 overflow-hidden bg-gray-800">
                  <img
                    src={product.imageUrl || `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><rect width="300" height="200" fill="%231f2937" rx="12"/><text x="150" y="110" text-anchor="middle" fill="%236b7280" font-size="48">${getCategoryIcon(product.category || '')}</text></svg>`}
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><rect width="300" height="200" fill="%231f2937" rx="12"/><text x="150" y="110" text-anchor="middle" fill="%236b7280" font-size="48">${getCategoryIcon(product.category || '')}</text></svg>`;
                    }}
                  />
                  {qty > 0 && (
                    <div className="absolute top-2 right-2 w-6 h-6 bg-orange-500 text-white text-xs rounded-full flex items-center justify-center font-bold shadow">
                      {qty}
                    </div>
                  )}
                  <div className="absolute bottom-2 left-2">
                    <span className="px-2 py-1 bg-black/50 backdrop-blur-sm text-white text-xs rounded-lg">
                      {product.category || 'Блюдо'}
                    </span>
                  </div>
                </div>

                {/* Информация */}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="text-white font-semibold text-sm leading-tight">{product.name}</h3>
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                      <span className="text-xs text-gray-400">4.8</span>
                    </div>
                  </div>
                  <p className="text-gray-500 text-xs mb-3 line-clamp-2 leading-relaxed">{product.description}</p>

                  <div className="flex items-center justify-between">
                    <span className="text-white font-bold text-base">
                      {product.price.toLocaleString('ru-RU')} ₽
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleProductClick(product);
                      }}
                      disabled={!product.isAvailable}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all bg-orange-500 hover:bg-orange-600 text-white shadow-lg shadow-orange-500/20 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-4 h-4" />
                      Выбрать
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {productsLoading && (
          <div className="flex items-center justify-center py-20 text-gray-500">
            <Loader2 className="w-8 h-8 animate-spin mr-3" />
            <span>Загрузка меню...</span>
          </div>
        )}

        {!productsLoading && filteredProducts.length === 0 && (
          <div className="text-center py-20 text-gray-600">
            <ChefHat className="w-16 h-16 mx-auto mb-4 opacity-20" />
            <p className="text-lg font-medium text-white mb-2">Ничего не найдено</p>
            <p className="text-sm text-gray-500 mb-4">
              {search ? `По запросу "${search}" ничего не найдено` : 'В этой категории пока нет блюд'}
            </p>
            {(search || selectedCategory !== 'Все') && (
              <button
                onClick={() => { setSearch(''); setSelectedCategory('Все'); }}
                className="text-orange-400 hover:text-orange-300 text-sm"
              >
                Сбросить все фильтры
              </button>
            )}
          </div>
        )}
      </div>

      {/* Модальное окно деталей продукта */}
      <ProductDetailsModal
        product={selectedProduct!}
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setSelectedProduct(null); }}
        onAddToCart={handleAddToCart}
        cartQuantity={selectedProduct ? getCartQty(selectedProduct.id) : 0}
      />
    </div>
  );
}
