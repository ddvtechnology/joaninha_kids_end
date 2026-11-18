/**
 * Ferramentas (Function Calling) para a IA da Joaninha Baby Kids
 * Consultas somente-leitura (read-only) no banco de dados Supabase
 */

export const AI_TOOLS_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "search_products",
      description:
        "Busca produtos no estoque da loja por nome, marca, referência, tamanho, categoria ou faixa de estoque. Use para responder perguntas sobre disponibilidade, preços, marcas ou itens zerados/baixos.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Termo de busca opcional (nome do produto, marca ou código de referência). Ex: 'vestido', 'kyly', 'conjunto'"
          },
          size: {
            type: "string",
            description: "Filtro opcional de tamanho exato (ex: 'RN', 'P', 'M', 'G', 'GG', '1', '2', '3', '4', '6', '8', '10', '12', '14', '16')"
          },
          category: {
            type: "string",
            description: "Filtro opcional de categoria (ex: 'ROUPA_FEMININA', 'ROUPA_MASCULINA', 'CALCADO', 'ACESSORIO', 'ENXOVAL')"
          },
          gender: {
            type: "string",
            description: "Filtro opcional de sexo ('MASCULINO', 'FEMININO', 'UNISSEX')"
          },
          stock_filter: {
            type: "string",
            enum: ["in_stock", "out_of_stock", "low_stock", "all"],
            description: "Filtro de estoque: 'in_stock' (>0), 'out_of_stock' (=0), 'low_stock' (entre 1 e 3 un.), ou 'all'. Padrão: 'in_stock'"
          },
          limit: {
            type: "number",
            description: "Máximo de itens detalhados para retornar (padrão 25)"
          }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_financial_summary",
      description:
        "Obtém o resumo financeiro completo (Faturamento, Custos/Despesas, Lucro Líquido, Ticket Médio, Vendas por Forma de Pagamento, Ranking de Vendedoras e Total de Produtos em Estoque) para um período.",
      parameters: {
        type: "object",
        properties: {
          period: {
            type: "string",
            enum: ["today", "yesterday", "week", "month", "last_month", "year", "custom"],
            description: "Período desejado: 'today' (hoje), 'yesterday' (ontem), 'week' (últimos 7 dias), 'month' (este mês), 'last_month' (mês passado), 'year' (este ano), 'custom' (datas personalizadas)."
          },
          start_date: {
            type: "string",
            description: "Data inicial no formato YYYY-MM-DD (usado quando period='custom')"
          },
          end_date: {
            type: "string",
            description: "Data final no formato YYYY-MM-DD (usado quando period='custom')"
          }
        },
        required: ["period"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_bills_and_expenses_overview",
      description:
        "Consulta contas a pagar (boletos pendentes, atrasados ou vencendo nos próximos dias) e maiores despesas por categoria. Ideal para conselhos financeiros, alertas de vencimento e fluxo de caixa.",
      parameters: {
        type: "object",
        properties: {
          status_filter: {
            type: "string",
            enum: ["UNPAID", "PENDENTE", "ATRASADO", "PAGO", "ALL"],
            description: "'UNPAID' traz todas as contas não pagas (PENDENTE + ATRASADO). Padrão: 'UNPAID'"
          },
          due_within_days: {
            type: "number",
            description: "Filtra contas que vencem nos próximos X dias (ex: 7, 15, 30)"
          }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_buying_and_replenishment_advice",
      description:
        "Analisa giro de vendas vs. estoque atual (Curva ABC) para dar conselhos de compras e reposição: identifica produtos e marcas campeões de venda que estão acabando, marcas mais lucrativas e produtos parados no estoque.",
      parameters: {
        type: "object",
        properties: {
          days_lookback: {
            type: "number",
            description: "Quantos dias para trás analisar o histórico de vendas (padrão: 60 dias)"
          },
          brand_filter: {
            type: "string",
            description: "Opcional: focar a análise em uma marca específica (ex: 'Kyly', 'Milon', 'Brandili')"
          }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "search_recent_sales",
      description:
        "Busca vendas recentes detalhadas por nome de cliente, vendedora, método de pagamento ou data.",
      parameters: {
        type: "object",
        properties: {
          customer_name: {
            type: "string",
            description: "Nome do cliente para filtrar"
          },
          seller: {
            type: "string",
            description: "Nome da vendedora (ex: 'Carol', 'Maria')"
          },
          payment_method: {
            type: "string",
            enum: ["PIX", "DINHEIRO", "CARTAO_DEBITO", "CARTAO_CREDITO"],
            description: "Método de pagamento opcional"
          },
          limit: {
            type: "number",
            description: "Quantidade de vendas a retornar (padrão 15)"
          }
        }
      }
    }
  }
];

/**
 * Busca todos os produtos ativos com paginação automática (supera limite de 1000 do Supabase)
 */
async function fetchAllActiveProducts(supabase) {
  const pageSize = 1000;
  let from = 0;
  let all = [];

  while (true) {
    const { data, error } = await supabase
      .from("products")
      .select("id, name, brand, reference, size, category, gender, cost_price, sale_price, stock_quantity")
      .eq("hidden", false)
      .order("name")
      .order("id")
      .range(from, from + pageSize - 1);

    if (error) throw error;
    if (!data || data.length === 0) break;
    all = all.concat(data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return Array.from(new Map(all.map((p) => [p.id, p])).values());
}

/**
 * Executa uma ferramenta solicitada pelo modelo
 */
export async function executeAiTool(supabase, toolName, args = {}) {
  try {
    switch (toolName) {
      case "search_products": {
        const products = await fetchAllActiveProducts(supabase);
        const query = (args.query || "").trim().toLowerCase();
        const size = (args.size || "").trim().toLowerCase();
        const category = (args.category || "").trim().toUpperCase();
        const gender = (args.gender || "").trim().toUpperCase();
        const stockFilter = args.stock_filter || "in_stock";
        const limit = Math.min(Number(args.limit) || 12, 25);

        const filtered = products.filter((p) => {
          const qty = p.stock_quantity ?? 0;
          if (stockFilter === "in_stock" && qty <= 0) return false;
          if (stockFilter === "out_of_stock" && qty !== 0) return false;
          if (stockFilter === "low_stock" && (qty <= 0 || qty > 3)) return false;

          if (size && (p.size || "").toLowerCase() !== size) return false;
          if (category && !(p.category || "").toUpperCase().includes(category)) return false;
          if (gender && (p.gender || "").toUpperCase() !== gender) return false;

          if (query) {
            const terms = query.split(/\s+/);
            const hay = `${p.name || ""} ${p.brand || ""} ${p.reference || ""} ${p.category || ""}`.toLowerCase();
            return terms.every((t) => hay.includes(t));
          }
          return true;
        });

        const totalUnits = filtered.reduce((acc, p) => acc + Math.max(0, p.stock_quantity ?? 0), 0);
        const totalValueSale = filtered.reduce(
          (acc, p) => acc + Math.max(0, p.stock_quantity ?? 0) * Number(p.sale_price || 0),
          0
        );

        return {
          total_matching_products: filtered.length,
          total_physical_units: totalUnits,
          total_stock_sale_value: Number(totalValueSale.toFixed(2)),
          showing: Math.min(filtered.length, limit),
          items: filtered.slice(0, limit).map((p) => ({
            name: p.name,
            brand: p.brand || "-",
            size: p.size || "-",
            sale_price: Number(p.sale_price || 0),
            stock: p.stock_quantity ?? 0
          }))
        };
      }

      case "get_financial_summary": {
        const now = new Date();
        let start = new Date();
        let end = new Date();

        const period = args.period || "month";
        if (period === "today") {
          start.setHours(0, 0, 0, 0);
          end.setHours(23, 59, 59, 999);
        } else if (period === "yesterday") {
          start.setDate(now.getDate() - 1);
          start.setHours(0, 0, 0, 0);
          end.setDate(now.getDate() - 1);
          end.setHours(23, 59, 59, 999);
        } else if (period === "week") {
          start.setDate(now.getDate() - 7);
          start.setHours(0, 0, 0, 0);
          end.setHours(23, 59, 59, 999);
        } else if (period === "month") {
          start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
          end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        } else if (period === "last_month") {
          start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
          end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
        } else if (period === "year") {
          start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
          end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
        } else if (period === "custom" && args.start_date) {
          start = new Date(`${args.start_date}T00:00:00`);
          end = args.end_date ? new Date(`${args.end_date}T23:59:59`) : new Date();
        }

        const fmtDate = (d) => {
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, "0");
          const day = String(d.getDate()).padStart(2, "0");
          return `${y}-${m}-${day}`;
        };

        const startDateStr = fmtDate(start);
        const endDateStr = fmtDate(end);

        // 1. Vendas paginadas
        let sales = [];
        let sFrom = 0;
        while (true) {
          const { data: sPage, error: sErr } = await supabase
            .from("sales")
            .select("id, total_amount, payment_method, seller, created_at")
            .gte("created_at", start.toISOString())
            .lte("created_at", end.toISOString())
            .range(sFrom, sFrom + 999);
          if (sErr) throw sErr;
          if (!sPage || sPage.length === 0) break;
          sales = sales.concat(sPage);
          if (sPage.length < 1000) break;
          sFrom += 1000;
        }

        // 2. Despesas + Contas Pagas (mesma regra oficial do Dashboard/Relatórios)
        const [{ data: expensesData }, { data: paidBillsData }, { data: linkedExpensesData }] =
          await Promise.all([
            supabase
              .from("expenses")
              .select("*")
              .gte("date", startDateStr)
              .lte("date", endDateStr),
            supabase
              .from("bills")
              .select("*")
              .eq("status", "PAGO")
              .or(
                `and(payment_date.gte.${startDateStr},payment_date.lte.${endDateStr}),and(payment_date.is.null,due_date.gte.${startDateStr},due_date.lte.${endDateStr})`
              ),
            supabase.from("expenses").select("id, bill_id, description, amount, date")
          ]);

        const linkedBillIds = new Set(
          (linkedExpensesData || []).map((e) => e.bill_id).filter(Boolean)
        );

        const isBillAlreadyInExpenses = (bill) => {
          if (linkedBillIds.has(bill.id)) return true;
          const billDesc = (bill.description || "").trim().toLowerCase();
          return (linkedExpensesData || []).some((e) => {
            const expDesc = (e.description || "").trim().toLowerCase();
            const expDate = (e.date || "").slice(0, 10);
            return expDesc === billDesc && (expDate === bill.due_date || expDate === bill.payment_date);
          });
        };

        const mappedPaidBills = (paidBillsData || [])
          .filter((b) => !isBillAlreadyInExpenses(b))
          .map((b) => ({
            description: b.description,
            amount: Number(b.amount),
            category: b.category,
            date: b.payment_date || b.due_date
          }));

        const allExpenses = [...(expensesData || []), ...mappedPaidBills];

        const revenue = sales.reduce((acc, s) => acc + Number(s.total_amount || 0), 0);
        const totalCosts = allExpenses.reduce((acc, e) => acc + Number(e.amount || 0), 0);
        const profit = revenue - totalCosts;

        // Agrupamento por método de pagamento e vendedora
        const byPaymentMethod = {};
        const bySeller = {};
        for (const s of sales) {
          const pm = s.payment_method || "OUTROS";
          byPaymentMethod[pm] = (byPaymentMethod[pm] || 0) + Number(s.total_amount || 0);
          const seller = s.seller || "Não informada";
          bySeller[seller] = (bySeller[seller] || 0) + Number(s.total_amount || 0);
        }

        // Agrupamento de despesas por categoria
        const expensesByCategory = {};
        for (const e of allExpenses) {
          const cat = e.category || "OUTROS";
          expensesByCategory[cat] = (expensesByCategory[cat] || 0) + Number(e.amount || 0);
        }

        // Estoque físico atual
        const allProds = await fetchAllActiveProducts(supabase);
        const totalPhysicalStock = allProds
          .filter((p) => (p.stock_quantity ?? 0) > 0)
          .reduce((acc, p) => acc + (p.stock_quantity ?? 0), 0);

        return {
          period: `${startDateStr} até ${endDateStr}`,
          revenue: Number(revenue.toFixed(2)),
          total_expenses: Number(totalCosts.toFixed(2)),
          net_profit: Number(profit.toFixed(2)),
          sales_count: sales.length,
          average_ticket: sales.length > 0 ? Number((revenue / sales.length).toFixed(2)) : 0,
          expenses_count: allExpenses.length,
          current_physical_stock_units: totalPhysicalStock,
          revenue_by_payment_method: byPaymentMethod,
          revenue_by_seller: bySeller,
          expenses_by_category: expensesByCategory
        };
      }

      case "get_bills_and_expenses_overview": {
        const statusFilter = args.status_filter || "UNPAID";
        let query = supabase.from("bills").select("*").order("due_date", { ascending: true });

        if (statusFilter === "UNPAID") {
          query = query.neq("status", "PAGO");
        } else if (statusFilter !== "ALL") {
          query = query.eq("status", statusFilter);
        }

        const { data: bills, error } = await query;
        if (error) throw error;

        const todayStr = new Date().toISOString().slice(0, 10);
        let filteredBills = bills || [];

        if (args.due_within_days) {
          const limitDate = new Date();
          limitDate.setDate(limitDate.getDate() + Number(args.due_within_days));
          const limitStr = limitDate.toISOString().slice(0, 10);
          filteredBills = filteredBills.filter((b) => b.due_date <= limitStr);
        }

        const totalAmount = filteredBills.reduce((acc, b) => acc + Number(b.amount || 0), 0);
        const overdueBills = filteredBills.filter(
          (b) => b.status === "ATRASADO" || (b.status !== "PAGO" && b.due_date < todayStr)
        );
        const overdueTotal = overdueBills.reduce((acc, b) => acc + Number(b.amount || 0), 0);

        return {
          today: todayStr,
          total_bills_found: filteredBills.length,
          total_amount: Number(totalAmount.toFixed(2)),
          overdue_count: overdueBills.length,
          overdue_total_amount: Number(overdueTotal.toFixed(2)),
          bills: filteredBills.slice(0, 15).map((b) => ({
            description: b.description,
            category: b.category,
            amount: Number(b.amount),
            due_date: b.due_date,
            status: b.status
          }))
        };
      }

      case "get_buying_and_replenishment_advice": {
        const days = Number(args.days_lookback) || 60;
        const brandFilter = (args.brand_filter || "").trim().toLowerCase();
        const sinceDate = new Date();
        sinceDate.setDate(sinceDate.getDate() - days);

        const [products, { data: saleItems, error: siErr }] = await Promise.all([
          fetchAllActiveProducts(supabase),
          supabase
            .from("sale_items")
            .select("product_id, product_name, quantity, unit_price, total_price, created_at")
            .gte("created_at", sinceDate.toISOString())
        ]);

        if (siErr) throw siErr;

        const prodMap = new Map(products.map((p) => [p.id, p]));
        const salesByProduct = new Map();
        const salesByBrand = new Map();

        for (const item of saleItems || []) {
          const prod = prodMap.get(item.product_id);
          const brand = (prod?.brand || "Sem Marca").trim();

          if (brandFilter && !brand.toLowerCase().includes(brandFilter)) continue;

          // Agrega por produto
          const prev = salesByProduct.get(item.product_id) || {
            product_id: item.product_id,
            name: prod?.name || item.product_name,
            brand,
            size: prod?.size || "-",
            current_stock: prod?.stock_quantity ?? 0,
            sale_price: Number(prod?.sale_price || item.unit_price || 0),
            qty_sold: 0,
            revenue: 0
          };
          prev.qty_sold += Number(item.quantity || 0);
          prev.revenue += Number(item.total_price || 0);
          salesByProduct.set(item.product_id, prev);

          // Agrega por marca
          const bPrev = salesByBrand.get(brand) || { brand, qty_sold: 0, revenue: 0 };
          bPrev.qty_sold += Number(item.quantity || 0);
          bPrev.revenue += Number(item.total_price || 0);
          salesByBrand.set(brand, bPrev);
        }

        const allSoldProducts = Array.from(salesByProduct.values()).sort(
          (a, b) => b.qty_sold - a.qty_sold
        );

        // 1. Produtos campeões de venda que precisam de reposição urgente (estoque <= 2)
        const urgentReplenishment = allSoldProducts
          .filter((p) => p.qty_sold >= 2 && p.current_stock <= 2)
          .slice(0, 8);

        // 2. Top marcas por faturamento
        const topBrands = Array.from(salesByBrand.values())
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 6)
          .map((b) => ({
            brand: b.brand,
            qty_sold: b.qty_sold,
            revenue: Number(b.revenue.toFixed(2))
          }));

        // 3. Produtos com maior estoque parado (zero vendas no período e estoque >= 4)
        const soldIds = new Set(salesByProduct.keys());
        const stagnantProducts = products
          .filter((p) => {
            if (brandFilter && !(p.brand || "").toLowerCase().includes(brandFilter)) return false;
            return !soldIds.has(p.id) && (p.stock_quantity ?? 0) >= 4;
          })
          .sort((a, b) => (b.stock_quantity ?? 0) - (a.stock_quantity ?? 0))
          .slice(0, 8)
          .map((p) => ({
            name: p.name,
            brand: p.brand || "-",
            size: p.size || "-",
            stock: p.stock_quantity,
            sale_price: Number(p.sale_price || 0)
          }));

        return {
          analyzed_period_days: days,
          urgent_replenishment_needed: urgentReplenishment,
          top_selling_products: allSoldProducts.slice(0, 8),
          top_performing_brands: topBrands,
          stagnant_stock_for_promotion: stagnantProducts
        };
      }

      case "search_recent_sales": {
        const limit = Math.min(Number(args.limit) || 8, 15);
        let query = supabase
          .from("sales")
          .select("id, total_amount, payment_method, seller, created_at, customer:customers(name), items:sale_items(product_name, quantity, unit_price, total_price)")
          .order("created_at", { ascending: false })
          .limit(100);

        if (args.payment_method) {
          query = query.eq("payment_method", args.payment_method);
        }
        if (args.seller) {
          query = query.ilike("seller", `%${args.seller}%`);
        }

        const { data, error } = await query;
        if (error) throw error;

        let results = data || [];
        if (args.customer_name) {
          const cSearch = args.customer_name.trim().toLowerCase();
          results = results.filter((s) =>
            (s.customer?.name || "").toLowerCase().includes(cSearch)
          );
        }

        return {
          count: Math.min(results.length, limit),
          sales: results.slice(0, limit).map((s) => ({
            date: s.created_at,
            customer: s.customer?.name || "Sem cliente",
            seller: s.seller || "-",
            payment_method: s.payment_method,
            total_amount: Number(s.total_amount),
            items: (s.items || []).map((i) => `${i.quantity}x ${i.product_name} (R$ ${Number(i.total_price).toFixed(2)})`)
          }))
        };
      }

      default:
        return { error: "Consulta indisponível no momento." };
    }
  } catch (err) {
    // Detalhes técnicos ficam apenas no log do servidor; a IA recebe mensagem genérica
    console.error(`Erro ao executar tool ${toolName}:`, err);
    return { error: "Não foi possível consultar essas informações agora. Tente novamente em instantes." };
  }
}
