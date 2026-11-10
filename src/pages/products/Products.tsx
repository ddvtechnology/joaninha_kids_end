import React, { useState, useEffect, useCallback } from 'react';
import { Package2, Search, Plus, Edit2, Trash2, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Product, ProductCategory } from '../../types';
import { PRODUCT_CATEGORIES } from '../../types';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

const MAX_PRODUCTS_LOAD = 5000;

function escapeIlike(term: string): string {
  return term.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

export default function Products() {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    category: 'VESTIDOS' as ProductCategory,
    brand: '',
    reference: '',
    size: '',
    gender: 'UNISSEX',
    sale_price: '',
    stock_quantity: ''
  });

  const fetchProducts = useCallback(async (search?: string, category?: string) => {
    setLoadingProducts(true);
    try {
      const term = (search ?? '').trim();
      const pageSize = 1000;
      let from = 0;
      let allProducts: Product[] = [];

      while (from < MAX_PRODUCTS_LOAD) {
        let query = supabase
          .from('products')
          .select('*')
          .eq('hidden', false)
          .order('name');

        if (category) {
          query = query.eq('category', category);
        }

        if (term.length > 0) {
          const pattern = `%${escapeIlike(term)}%`;
          query = query.or(
            `name.ilike.${pattern},reference.ilike.${pattern},brand.ilike.${pattern},size.ilike.${pattern}`
          );
        }

        const { data, error } = await query.range(from, from + pageSize - 1);

        if (error) {
          toast.error('Erro ao carregar produtos');
          return;
        }

        if (!data || data.length === 0) break;
        allProducts = [...allProducts, ...(data as Product[])];
        if (data.length < pageSize) break;
        from += pageSize;
      }

      setProducts(allProducts);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    const term = searchTerm.trim();
    if (term === '') {
      fetchProducts('', selectedCategory || undefined);
      return;
    }
    const timerId = window.setTimeout(() => {
      fetchProducts(term, selectedCategory || undefined);
    }, 300);
    return () => window.clearTimeout(timerId);
  }, [searchTerm, selectedCategory, fetchProducts]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setFormData({
      name: '',
      category: 'VESTIDOS',
      brand: '',
      reference: '',
      size: '',
      gender: 'UNISSEX',
      sale_price: '',
      stock_quantity: ''
    });
    setEditingProduct(null);
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      category: product.category,
      brand: product.brand || '',
      reference: product.reference || '',
      size: product.size || '',
      gender: product.gender || 'UNISSEX',
      sale_price: product.sale_price?.toString() || '',
      stock_quantity: product.stock_quantity?.toString() || ''
    });
    setShowModal(true);
  };

  const handleDelete = async (productId: string) => {
    if (!confirm('Tem certeza que deseja deletar este produto?')) return;

    const { error } = await supabase
      .from('products')
      .update({ hidden: true }) // Soft delete (ocultar)
      .eq('id', productId);

    if (error) {
      toast.error('Erro ao deletar produto');
      return;
    }

    toast.success('Produto deletado com sucesso');
    fetchProducts(searchTerm, selectedCategory || undefined);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const productData = {
      ...formData,
      sale_price: parseFloat(formData.sale_price) || 0,
      stock_quantity: parseInt(formData.stock_quantity) || 0,
      updated_at: new Date().toISOString(),
      updated_by: user?.email,
      hidden: false
    };

    if (editingProduct) {
      const { error } = await supabase
        .from('products')
        .update(productData)
        .eq('id', editingProduct.id);

      if (error) {
        toast.error('Erro ao atualizar produto');
        return;
      }

      toast.success('Produto atualizado com sucesso');
    } else {
      const { error } = await supabase
        .from('products')
        .insert([{ ...productData, created_by: user?.email }]);

      if (error) {
        toast.error('Erro ao cadastrar produto');
        return;
      }

      toast.success('Produto cadastrado com sucesso');
    }

    setShowModal(false);
    resetForm();
    fetchProducts(searchTerm, selectedCategory || undefined);
  };

  const filteredProducts = products;

  return (
    <div>
      {/* Cabeçalho */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Package2 className="w-8 h-8 text-pink-600" />
          <h1 className="text-2xl font-semibold text-gray-900">Produtos</h1>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-pink-600 text-white rounded-xl hover:bg-pink-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Novo Produto
        </button>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-xl shadow-sm">
        <div className="p-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="flex-1 relative">
              <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar produtos..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-lg border-2 border-gray-200 focus:border-pink-500 focus:ring focus:ring-pink-200 focus:ring-opacity-50 transition-colors"
              />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-pink-500 focus:ring focus:ring-pink-200 focus:ring-opacity-50 transition-colors"
            >
              <option value="">Todas as Categorias</option>
              {PRODUCT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          {/* Tabela de Produtos */}
          <div className="overflow-x-auto">
            {loadingProducts ? (
              <div className="py-12 text-center text-gray-500">Carregando produtos...</div>
            ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <th className="text-left py-3 px-2 font-semibold">Nome</th>
                  <th className="text-left py-3 px-2 font-semibold">Marca</th>
                  <th className="text-left py-3 px-2 font-semibold">Referência</th>
                  <th className="text-center py-3 px-1 font-semibold">Tam.</th>
                  <th className="text-left py-3 px-2 font-semibold">Categoria</th>
                  <th className="text-center py-3 px-1 font-semibold">Sexo</th>
                  <th className="text-right py-3 px-2 font-semibold">Preço</th>
                  <th className="text-center py-3 px-1 font-semibold">Estoque</th>
                  <th className="text-right py-3 px-2 font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                    <td className="py-2.5 px-2">
                      <p className="font-medium text-gray-900 leading-tight">{product.name}</p>
                    </td>
                    <td className="py-2.5 px-2">
                      <p className="text-gray-600 text-xs whitespace-nowrap">{product.brand || '-'}</p>
                    </td>
                    <td className="py-2.5 px-2">
                      <p className="text-gray-600 text-xs whitespace-nowrap">{product.reference || '-'}</p>
                    </td>
                    <td className="py-2.5 px-1 text-center font-medium text-gray-700 whitespace-nowrap">
                      {product.size || '-'}
                    </td>
                    <td className="py-2.5 px-2 text-xs text-gray-600 whitespace-nowrap">
                      {product.category?.replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 px-1 text-center text-xs text-gray-600 whitespace-nowrap">
                      {product.gender || 'UNISSEX'}
                    </td>
                    <td className="py-2.5 px-2 text-right font-medium text-gray-900 whitespace-nowrap">
                      R$ {(product.sale_price ?? 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-1 text-center whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-xs font-semibold ${
                          (product.stock_quantity ?? 0) <= 5
                            ? 'bg-red-100 text-red-700'
                            : 'bg-green-100 text-green-700'
                        }`}
                      >
                        {product.stock_quantity ?? 0}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleEdit(product)}
                          className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                          title="Editar"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(product.id)}
                          className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                          title="Excluir"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Cadastro/Edição */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-xl font-semibold text-gray-900">
                {editingProduct ? 'Editar Produto' : 'Novo Produto'}
              </h2>
              <button
                onClick={() => {
                  setShowModal(false);
                  resetForm();
                }}
                className="p-2 rounded-lg hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 rounded-xl border-2 border-gray-200 focus:border-pink-500 focus:ring focus:ring-pink-200 focus:ring-opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Categoria</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 rounded-xl border-2 border-gray-200 focus:border-pink-500 focus:ring focus:ring-pink-200 focus:ring-opacity-50"
                  >
                    {PRODUCT_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sexo</label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 rounded-xl border-2 border-gray-200 focus:border-pink-500 focus:ring focus:ring-pink-200 focus:ring-opacity-50"
                  >
                    <option value="UNISSEX">Unissex</option>
                    <option value="FEMININO">Feminino</option>
                    <option value="MASCULINO">Masculino</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Marca</label>
                  <input
                    type="text"
                    name="brand"
                    value={formData.brand}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 rounded-xl border-2 border-gray-200 focus:border-pink-500 focus:ring focus:ring-pink-200 focus:ring-opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Referência</label>
                  <input
                    type="text"
                    name="reference"
                    value={formData.reference}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 rounded-xl border-2 border-gray-200 focus:border-pink-500 focus:ring focus:ring-pink-200 focus:ring-opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tamanho</label>
                  <input
                    type="text"
                    name="size"
                    value={formData.size}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 rounded-xl border-2 border-gray-200 focus:border-pink-500 focus:ring focus:ring-pink-200 focus:ring-opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Preço de Venda</label>
                  <input
                    type="number"
                    name="sale_price"
                    value={formData.sale_price}
                    onChange={handleInputChange}
                    required
                    min="0"
                    step="0.01"
                    className="w-full px-4 py-2 rounded-xl border-2 border-gray-200 focus:border-pink-500 focus:ring focus:ring-pink-200 focus:ring-opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Quantidade em Estoque</label>
                  <input
                    type="number"
                    name="stock_quantity"
                    value={formData.stock_quantity}
                    onChange={handleInputChange}
                    required
                    min="0"
                    className="w-full px-4 py-2 rounded-xl border-2 border-gray-200 focus:border-pink-500 focus:ring focus:ring-pink-200 focus:ring-opacity-50"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="px-4 py-2 border border-gray-200 rounded-xl hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-pink-600 text-white rounded-xl hover:bg-pink-700"
                >
                  {editingProduct ? 'Atualizar' : 'Cadastrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}