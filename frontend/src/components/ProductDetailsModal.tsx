import { useState } from 'react';
import { X, Plus, Minus, ShoppingCart, Check, Flame, Leaf, Droplets } from 'lucide-react';
import type { Product } from '../api/api';

interface ProductDetailsModalProps {
  product: Product;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number, removedItems: string[], addedItems: string[]) => void;
  cartQuantity: number;
}

interface Option {
  id: string;
  name: string;
  price: number;
  type: 'remove' | 'add';
}

const REMOVE_OPTIONS: Option[] = [
  { id: 'no_onion', name: 'Без лука', price: 0, type: 'remove' },
  { id: 'no_pickles', name: 'Без солений', price: 0, type: 'remove' },
  { id: 'no_sauce', name: 'Без соуса', price: 0, type: 'remove' },
  { id: 'no_cheese', name: 'Без сыра', price: 0, type: 'remove' },
  { id: 'no_lettuce', name: 'Без салата', price: 0, type: 'remove' },
];

const ADD_OPTIONS: Option[] = [
  { id: 'extra_cheese', name: 'Дополнительный сыр', price: 50, type: 'add' },
  { id: 'extra_bacon', name: 'Дополнительный бекон', price: 80, type: 'add' },
  { id: 'extra_sauce', name: 'Дополнительный соус', price: 30, type: 'add' },
  { id: 'jalapeno', name: 'Халапеньо', price: 40, type: 'add' },
  { id: 'avocado', name: 'Авокадо', price: 60, type: 'add' },
  { id: 'double_patty', name: 'Двойная котлета', price: 150, type: 'add' },
  { id: 'mushrooms', name: 'Грибы', price: 45, type: 'add' },
  { id: 'caramelized_onion', name: 'Карамелизированный лук', price: 35, type: 'add' },
];

export default function ProductDetailsModal({
  product,
  isOpen,
  onClose,
  onAddToCart,
  cartQuantity,
}: ProductDetailsModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [removedItems, setRemovedItems] = useState<string[]>([]);
  const [addedItems, setAddedItems] = useState<string[]>([]);

  if (!isOpen) return null;

  const basePrice = product.price;
  const additionsPrice = addedItems.reduce((sum, id) => {
    const opt = ADD_OPTIONS.find(o => o.id === id);
    return sum + (opt?.price || 0);
  }, 0);
  const totalPrice = (basePrice + additionsPrice) * quantity;

  const toggleRemove = (id: string) => {
    setRemovedItems(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleAdd = (id: string) => {
    setAddedItems(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleAddToCart = () => {
    onAddToCart(product, quantity, removedItems, addedItems);
    onClose();
    // Reset state
    setQuantity(1);
    setRemovedItems([]);
    setAddedItems([]);
  };

  const getCategoryIcon = (category: string | null) => {
    switch (category) {
      case 'Бургеры':
        return '🍔';
      case 'Хотдоги':
        return '🌭';
      case 'Биг Доги':
        return '🌭';
      case 'Шаурма':
        return '🥙';
      case 'Боксы':
        return '🍱';
      case 'Напитки':
        return '🥤';
      case 'Добавки':
        return '🍟';
      default:
        return '🍽️';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Задний фон */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      {/* Модальное окно */}
      <div className="relative bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Шапка */}
        <div className="relative h-48 bg-gray-800">
          <img
            src={product.imageUrl || `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200"><rect width="400" height="200" fill="%231f2937" rx="12"/><text x="200" y="110" text-anchor="middle" fill="%236b7280" font-size="64">${getCategoryIcon(product.category)}</text></svg>`}
            alt={product.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-transparent to-transparent" />

          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-10 h-10 bg-black/50 hover:bg-black/70 text-white rounded-full flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-6 right-6">
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-1 bg-orange-500/20 text-orange-400 text-xs rounded-full">
                {product.category || 'Блюдо'}
              </span>
              {cartQuantity > 0 && (
                <span className="px-2 py-1 bg-emerald-500/20 text-emerald-400 text-xs rounded-full flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  В корзине: {cartQuantity}
                </span>
              )}
            </div>
            <h2 className="text-2xl font-bold text-white">{product.name}</h2>
          </div>
        </div>

        {/* Содержимое */}
        <div className="p-6 overflow-y-auto max-h-[50vh]">
          <p className="text-gray-400 mb-6">{product.description}</p>

          {/* Убрать из блюда */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Leaf className="w-4 h-4 text-emerald-400" />
              Убрать из блюда
            </h3>
            <div className="flex flex-wrap gap-2">
              {REMOVE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => toggleRemove(opt.id)}
                  className={`px-3 py-2 rounded-lg text-sm transition-all border ${
                    removedItems.includes(opt.id)
                      ? 'bg-red-500/20 border-red-500/50 text-red-400'
                      : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600'
                  }`}
                >
                  {removedItems.includes(opt.id) && <Check className="w-3 h-3 inline mr-1" />}
                  {opt.name}
                </button>
              ))}
            </div>
          </div>

          {/* Добавить в блюдо */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-400" />
              Добавить в блюдо
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ADD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => toggleAdd(opt.id)}
                  className={`p-3 rounded-lg text-left transition-all border ${
                    addedItems.includes(opt.id)
                      ? 'bg-orange-500/20 border-orange-500/50'
                      : 'bg-gray-800 border-gray-700 hover:border-gray-600'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <span className={`text-sm ${addedItems.includes(opt.id) ? 'text-orange-400' : 'text-gray-400'}`}>
                      {addedItems.includes(opt.id) && <Check className="w-3 h-3 inline mr-1" />}
                      {opt.name}
                    </span>
                  </div>
                  <span className="text-xs text-gray-500">+{opt.price} ₽</span>
                </button>
              ))}
            </div>
          </div>

          {/* Выбор количества */}
          <div className="flex items-center gap-4 mb-6">
            <span className="text-sm font-semibold text-white">Количество:</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="w-10 h-10 bg-gray-800 hover:bg-gray-700 text-white rounded-lg flex items-center justify-center transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-white font-bold text-lg w-8 text-center">{quantity}</span>
              <button
                onClick={() => setQuantity(quantity + 1)}
                className="w-10 h-10 bg-gray-800 hover:bg-gray-700 text-white rounded-lg flex items-center justify-center transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Подвал */}
        <div className="border-t border-gray-800 p-6 flex items-center justify-between bg-gray-900">
          <div>
            <p className="text-sm text-gray-400">Итого</p>
            <p className="text-2xl font-bold text-white">{totalPrice.toLocaleString('ru-RU')} ₽</p>
            {additionsPrice > 0 && (
              <p className="text-xs text-gray-500">
                Базовая цена: {basePrice.toLocaleString('ru-RU')} ₽ + Добавки: {additionsPrice.toLocaleString('ru-RU')} ₽
              </p>
            )}
          </div>
          <button
            onClick={handleAddToCart}
            className="flex items-center gap-2 bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white font-semibold rounded-xl px-6 py-3 transition-all shadow-lg shadow-orange-500/20"
          >
            <ShoppingCart className="w-5 h-5" />
            Добавить в корзину
          </button>
        </div>
      </div>
    </div>
  );
}
