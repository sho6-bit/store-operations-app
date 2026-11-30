import { useEffect, useMemo, useState } from "react"

import "./appLayout.css"
import Sidebar from "./Sidebar/Sidebar.jsx"
import TopBar from "./Topbar/TopBar.jsx"
import CashFlowPage from "../../pages/CashFlow/CashFlowPage.jsx"
import LoansPage from "../../pages/Loans/LoansPage.jsx"
import CustomersPage from "../../pages/Customers/CustomersPage.jsx"
import DashboardPage from "../../pages/Dashboard/DashboardPage.jsx"
import InventoryPage from "../../pages/Inventory/InventoryPage.jsx"
import PurchasesPage from "../../pages/Purchases/PurchasesPage.jsx"
import ReportsPage from "../../pages/Reports/ReportsPage.jsx"
import SalesPage from "../../pages/Sales/SalesPage.jsx"
import SettingPage from "../../pages/Settings/SettingsPage.jsx"
import SuppliersPage from "../../pages/Suppliers/SuppliersPage.jsx"
import TransactionFormModal from "../forms/TransactionFormModal.jsx"
import CashEntryModal from "../forms/CashEntryModal.jsx"
import SettlementModal from "../../pages/Sales/SettlementModal.jsx"
import { createId, readStoreData, writeStoreData } from "../../services/dataProvider.js"
import { readAppSettings, writeAppSettings } from "../../services/settingsProvider.js"
import { supabase } from "../../lib/supabaseClient.js"

const pageTitles = {
  dashboard: "Dashboard", sales: "Penjualan", purchases: "Pembelian", inventory: "Stok",
  customers: "Customer", suppliers: "Supplier", cash: "Kas & Bank", loans: "Pinjaman", reports: "Laporan", settings: "Pengaturan",
}

function sum(values) {
  return values.reduce((total, value) => total + (Number(value) || 0), 0)
}

function AppLayout({ onLogout }) {
  const [activeItem, setActiveItem] = useState("dashboard")
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false)
  const [selectedBusinessUnit, setSelectedBusinessUnit] = useState("all")
  const [searchValue, setSearchValue] = useState("")
  const [isDarkMode, setIsDarkMode] = useState(false)
  const [store, setStore] = useState(readStoreData)
  const [settings, setSettings] = useState(readAppSettings)
  const [cloudUserId, setCloudUserId] = useState(null)
  const [isCloudReady, setIsCloudReady] = useState(false)
  const [cloudSyncError, setCloudSyncError] = useState("")
  const [transactionDraft, setTransactionDraft] = useState(null)
  const [isCashModalOpen, setIsCashModalOpen] = useState(false)
  const [cashEntryDraft, setCashEntryDraft] = useState(null)
  const [settlementSale, setSettlementSale] = useState(null)

  useEffect(() => { writeStoreData(store) }, [store])
  useEffect(() => { writeAppSettings(settings) }, [settings])
  useEffect(() => {
    let isActive = true
    async function loadCloudData() {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (userError) throw userError
        if (!user) throw new Error("Sesi login tidak ditemukan.")
        const { data: row, error } = await supabase.from("store_app_data").select("app_data").eq("user_id", user.id).maybeSingle()
        if (error) throw error
        const collections = ["products", "customers", "suppliers", "sales", "purchases", "cashTransactions"]
        const savedStore = row?.app_data?.store
        const hasSavedStore = savedStore && collections.every((key) => Array.isArray(savedStore[key]))
        if (hasSavedStore) {
          if (isActive) {
            setStore({ ...Object.fromEntries(collections.map((key) => [key, savedStore[key]])), loans: Array.isArray(savedStore.loans) ? savedStore.loans : [] })
            if (row.app_data.settings) setSettings(row.app_data.settings)
          }
        } else {
          const initialData = { store: readStoreData(), settings: readAppSettings() }
          const { error: saveError } = await supabase.from("store_app_data").upsert({ user_id: user.id, app_data: initialData, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
          if (saveError) throw saveError
        }
        if (isActive) {
          setCloudUserId(user.id)
          setCloudSyncError("")
          setIsCloudReady(true)
        }
      } catch (error) {
        if (isActive) {
          setCloudSyncError(error?.message || "Data belum dapat disambungkan ke Supabase.")
          setIsCloudReady(true)
        }
      }
    }
    loadCloudData()
    return () => { isActive = false }
  }, [])

  useEffect(() => {
    if (!isCloudReady || !cloudUserId) return undefined
    let isActive = true
    const timer = window.setTimeout(async () => {
      const { error } = await supabase.from("store_app_data").upsert({ user_id: cloudUserId, app_data: { store, settings }, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
      if (isActive) setCloudSyncError(error?.message || "")
    }, 500)
    return () => { isActive = false; window.clearTimeout(timer) }
  }, [store, settings, isCloudReady, cloudUserId])

  async function saveSettings(nextSettings) {
    const normalizedSettings = { ...nextSettings, storeProfile: { ...nextSettings.storeProfile, name: "Toko Noni" } }
    if (!cloudUserId) throw new Error("Sesi Supabase belum siap. Muat ulang halaman lalu coba lagi.")
    const { error } = await supabase.from("store_app_data").upsert({
      user_id: cloudUserId,
      app_data: { store, settings: normalizedSettings },
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" })
    if (error) throw error
    setSettings(normalizedSettings)
  }
  function restoreBackup(backup) {
    setStore({ ...backup.store, loans: Array.isArray(backup.store.loans) ? backup.store.loans : [] })
    if (backup.settings) setSettings(backup.settings)
  }
  function addParty(kind, party) {
    const id = createId()
    const record = { ...party, id }
    setStore((current) => ({ ...current, [kind]: [...current[kind], record] }))
    return record
  }

  function saveCustomer(customer) { addParty("customers", customer) }
  function updateCustomer(id, customer) {
    setStore((current) => ({ ...current, customers: current.customers.map((item) => item.id === id ? { ...item, ...customer } : item) }))
  }
  function deleteCustomer(id) {
    setStore((current) => ({ ...current, customers: current.customers.filter((item) => item.id !== id) }))
  }
  function saveSupplier(supplier) { addParty("suppliers", supplier) }
  function updateSupplier(id, supplier) {
    setStore((current) => ({ ...current, suppliers: current.suppliers.map((item) => item.id === id ? { ...item, ...supplier } : item) }))
  }
  function deleteSupplier(id) {
    setStore((current) => ({ ...current, suppliers: current.suppliers.filter((item) => item.id !== id) }))
  }

  function deleteProduct(id) {
    setStore((current) => ({ ...current, products: current.products.filter((item) => item.id !== id) }))
  }

  function deleteTransaction(type, id) {
    const collection = type === "sale" ? "sales" : "purchases"
    const record = store[collection].find((item) => item.id === id)
    if (!record) throw new Error("Transaksi tidak ditemukan.")
    const lines = Array.isArray(record.items) && record.items.length
      ? record.items
      : record.productId ? [{ productId: record.productId, sku: record.sku, quantity: record.quantity }] : []
    const stockChanges = new Map()
    lines.forEach((line) => {
      const product = store.products.find((item) => item.id === line.productId) || store.products.find((item) => item.sku === line.sku)
      if (!product) return
      const quantity = Number(line.quantity) || 0
      const change = type === "sale" ? quantity : -quantity
      stockChanges.set(product.id, (stockChanges.get(product.id) || 0) + change)
    })
    if (type === "purchase") {
      for (const [productId, change] of stockChanges) {
        const product = store.products.find((item) => item.id === productId)
        const quantityToRemove = Math.abs(change)
        if (Number(product?.stock || 0) < quantityToRemove) {
          throw new Error("Stok " + (product?.name || "produk") + " tersisa " + (product?.stock || 0) + ", sedangkan pembelian ini menambah " + quantityToRemove + ". Barang kemungkinan sudah terjual. Koreksi transaksi terkait terlebih dahulu agar stok tidak menjadi negatif.")
        }
      }
    }
    const settlementIds = new Set((record.settlements || []).map((payment) => payment.id).filter(Boolean))
    const category = type === "sale" ? "Penjualan" : "Pembelian"
    const initialAmount = record.paymentMethod === "Hutang Usaha" ? 0 : record.paymentMethod === "DP" ? Number(record.downPayment || 0) : Number(record.total || 0)
    const invoice = record.number || record.invoiceNumber
    setStore((current) => ({
      ...current,
      [collection]: current[collection].filter((item) => item.id !== id),
      products: current.products.map((product) => {
        const change = stockChanges.get(product.id)
        return change == null ? product : { ...product, stock: Number(product.stock || 0) + change }
      }),
      cashTransactions: current.cashTransactions.filter((entry) => {
        if (entry.sourceTransactionId === id || (type === "sale" && entry.transactionId === id)) return false
        if (entry.sourceSettlementId && settlementIds.has(entry.sourceSettlementId)) return false
        if (type === "sale" && entry.transactionId === id && entry.category === "Pelunasan Penjualan") return false
        const isLegacyLinkedMovement = !entry.sourceTransactionId && !entry.sourceSettlementId && entry.category === category && entry.reference === invoice && entry.businessUnit === record.businessUnit && entry.date === record.date && Number(entry.amount) === initialAmount
        return !isLegacyLinkedMovement
      }),
    }))
  }

  function saveProduct(product) {
    const duplicate = store.products.some((item) => item.sku?.toLowerCase() === product.sku?.toLowerCase() && (item.businessUnitId ?? item.businessUnit) === product.businessUnit && item.id !== product.id)
    if (duplicate) throw new Error("SKU sudah digunakan. Gunakan SKU yang berbeda.")
    setStore((current) => {
      if (product.id && current.products.some((item) => item.id === product.id)) {
        return { ...current, products: current.products.map((item) => item.id === product.id ? { ...item, ...product } : item) }
      }
      return { ...current, products: [...current.products, { ...product, id: createId(), stock: product.stock ?? 0, createdAt: product.createdAt || new Date().toISOString() }] }
    })
  }

  function saveTransaction(payload, existingTransaction = null) {
    const collection = payload.type === "sale" ? "sales" : "purchases"
    const duplicate = store[collection].some((item) =>
      item.id !== existingTransaction?.id && String(item.number).toLowerCase() === payload.invoiceNumber.toLowerCase(),
    )
    if (duplicate) throw new Error("Nomor invoice tersebut sudah digunakan pada transaksi sejenis.")

    // Resolve master-catalog selections to the unit's existing inventory row by SKU.
    const unitKey = (value) => String(value || "").trim().toLocaleLowerCase("id-ID")
    const transactionItems = payload.items.map((item) => {
      if (item.product.id) return item
      const localProduct = store.products.find((product) =>
        unitKey(product.businessUnitId ?? product.businessUnit) === unitKey(payload.businessUnit) &&
        unitKey(product.sku) === unitKey(item.product.sku),
      )
      return localProduct ? { ...item, product: localProduct } : item
    })
    // Produk yang sama tetap boleh dipakai di unit lain, tetapi tidak boleh didaftarkan dua kali dalam unit ini.
    const newSkus = transactionItems.filter((item) => !item.product.id).map((item) => item.product.sku.toLowerCase())
    if (newSkus.some((sku) => store.products.some((product) => product.sku?.toLowerCase() === sku && (product.businessUnitId ?? product.businessUnit) === payload.businessUnit))) {
      throw new Error("Salah satu SKU produk baru sudah terdaftar. Pilih produk yang tersedia.")
    }
    const partyCollection = payload.type === "sale" ? "customers" : "suppliers"
    const party = payload.party.id ? payload.party : { ...payload.party, id: createId() }
    const lineItems = transactionItems.map((item) => {
      const product = item.product.id ? item.product : { ...item.product, id: createId(), stock: 0, businessUnit: payload.businessUnit, createdAt: new Date().toISOString() }
      const previousLine = existingTransaction?.items?.find((line) => line.productId === product.id || line.sku === product.sku)
      return {
        productId: product.id,
        product,
        sku: product.sku,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discount: item.discount,
        total: item.total,
        costPriceAtSale: payload.type === "sale"
          ? item.costPriceAtSale ?? (previousLine ? previousLine.costPriceAtSale ?? null : product.costPrice ?? product.cost ?? null)
          : null,
      }
    })
    const total = sum(lineItems.map((item) => item.total))
    const recordId = existingTransaction?.id || createId()
    const existingSettlements = existingTransaction?.settlements || []
    const settlementTotal = sum(existingSettlements.map((payment) => payment.amount))
    const isBusinessDebt = payload.type === "purchase" && payload.paymentMethod === "Hutang Usaha"
    const initialPaymentAmount = isBusinessDebt ? 0 : payload.paymentMethod === "DP" ? payload.downPayment : total
    if (settlementTotal + initialPaymentAmount > total) {
      throw new Error("Total invoice tidak boleh lebih kecil dari pembayaran yang sudah diterima.")
    }
    const paidAmount = initialPaymentAmount + settlementTotal
    const record = {
      id: recordId, number: payload.invoiceNumber, invoiceNumber: payload.invoiceNumber,
      date: payload.date, businessUnit: payload.businessUnit, partyId: party.id,
      customer: payload.type === "sale" ? party.name : undefined,
      supplier: payload.type === "purchase" ? party.name : undefined,
      paymentMethod: payload.paymentMethod,
      paymentChannel: payload.paymentChannel || "",
      leasingProvider: payload.leasingProvider || "",
      dueDate: payload.dueDate || "",
      downPayment: payload.paymentMethod === "DP" ? payload.downPayment : 0,
      paidAmount,
      remainingAmount: Math.max(0, total - paidAmount),
      note: payload.note || "",
      settlements: existingSettlements,
      items: lineItems.map((item) => Object.fromEntries(
        Object.entries(item).filter(([key]) => key !== "product"),
      )),
      total,
      status: isBusinessDebt ? "Hutang" : payload.type === "sale" && paidAmount < total ? "Piutang" : "Lunas",
    }
    const cashMovement = isBusinessDebt ? null : {
      id: createId(),
      sourceTransactionId: recordId,
      date: payload.date,
      businessUnit: payload.businessUnit,
      type: payload.type === "sale" ? "income" : "expense",
      accountType: (payload.paymentMethod === "DP" ? payload.paymentChannel : payload.paymentMethod) === "Cash" ? "cash" : "bank",
      account: payload.paymentMethod === "Kredit" ? "Kredit Â· " + payload.leasingProvider : payload.paymentMethod === "DP" ? payload.paymentChannel : payload.paymentMethod,
      amount: initialPaymentAmount,
      category: payload.type === "sale" ? "Penjualan" : "Pembelian",
      description: (payload.type === "sale" ? "Penjualan " : "Pembelian ") + payload.invoiceNumber + (party.name ? " Â· " + party.name : ""),
      reference: payload.invoiceNumber,
      paymentMethod: payload.paymentMethod,
    }

    setStore((current) => {
      const parties = current[partyCollection].some((item) => item.id === party.id)
        ? current[partyCollection].map((item) => item.id === party.id ? { ...item, ...party } : item)
        : [...current[partyCollection], party]
      let products = [...current.products]
      const stockChanges = new Map()
      const oldLines = existingTransaction
        ? Array.isArray(existingTransaction.items) && existingTransaction.items.length
          ? existingTransaction.items
          : existingTransaction.productId
            ? [{ productId: existingTransaction.productId, quantity: existingTransaction.quantity, unitPrice: existingTransaction.unitPrice }]
            : []
        : []
      oldLines.forEach((line) => {
        const quantity = Number(line.quantity) || 0
        const reverseChange = payload.type === "sale" ? quantity : -quantity
        stockChanges.set(line.productId, (stockChanges.get(line.productId) || 0) + reverseChange)
      })
      lineItems.forEach((line) => {
        if (!products.some((item) => item.id === line.productId)) products.push({ ...line.product, stock: 0 })
        const newChange = payload.type === "sale" ? -line.quantity : line.quantity
        stockChanges.set(line.productId, (stockChanges.get(line.productId) || 0) + newChange)
      })
      products = products.map((product) => {
        const stockChange = stockChanges.get(product.id)
        const updatedLine = lineItems.find((line) => line.productId === product.id)
        return {
          ...product,
          ...(stockChange == null ? {} : { stock: (Number(product.stock) || 0) + stockChange }),
          ...(product.businessUnit ? {} : { businessUnit: payload.businessUnit }),
          ...(payload.type === "purchase" && updatedLine ? { costPrice: updatedLine.unitPrice } : {}),
        }
      })

      let cashTransactions = current.cashTransactions.filter((entry) => entry.sourceTransactionId !== recordId)
      if (existingTransaction && !current.cashTransactions.some((entry) => entry.sourceTransactionId === recordId)) {
        const matchingMovementIndex = cashTransactions.findIndex((entry) =>
          entry.reference === existingTransaction.number &&
          entry.businessUnit === existingTransaction.businessUnit &&
          entry.date === existingTransaction.date &&
          entry.amount === existingTransaction.total &&
          entry.paymentMethod === existingTransaction.paymentMethod &&
          entry.category === (payload.type === "sale" ? "Penjualan" : "Pembelian"),
        )
        if (matchingMovementIndex >= 0) cashTransactions = cashTransactions.filter((_, index) => index !== matchingMovementIndex)
      }
      if (cashMovement) cashTransactions = [...cashTransactions, cashMovement]

      const records = existingTransaction
        ? current[collection].map((item) => item.id === recordId ? record : item)
        : [...current[collection], record]
      return { ...current, [partyCollection]: parties, products, [collection]: records, cashTransactions }
    })
  }

  function saveSettlement({ transactionId, date, channel }) {
    const sale = store.sales.find((item) => item.id === transactionId)
    if (!sale) throw new Error("Transaksi penjualan tidak ditemukan.")
    const remaining = Number(sale.remainingAmount ?? (sale.total - (sale.paidAmount || 0)))
    if (remaining <= 0) throw new Error("Transaksi ini sudah lunas.")
    const settlementId = createId()
    const payment = { id: settlementId, date, method: channel, amount: remaining }
    const movement = {
      id: createId(), sourceSettlementId: settlementId, transactionId: sale.id,
      date, businessUnit: sale.businessUnit, type: "income",
      accountType: channel === "Cash" ? "cash" : "bank", account: channel,
      amount: remaining, category: "Pelunasan Penjualan",
      description: "Pelunasan invoice " + sale.number + (sale.customer ? " Â· " + sale.customer : ""),
      reference: sale.number, paymentMethod: channel,
    }
    setStore((current) => ({
      ...current,
      sales: current.sales.map((item) => item.id === sale.id ? {
        ...item,
        settlements: [...(item.settlements || []), payment],
        paidAmount: Number(item.paidAmount || 0) + remaining,
        remainingAmount: 0,
        status: "Lunas",
      } : item),
      cashTransactions: [...current.cashTransactions, movement],
    }))
  }

  function saveCashEntry(entry, existingId = null) {
    const account = settings.accounts[entry.businessUnit]?.[entry.accountType] || entry.account
    if (existingId) {
      setStore((current) => ({ ...current, cashTransactions: current.cashTransactions.map((item) => item.id === existingId ? { ...item, ...entry, account, id: existingId } : item) }))
      return
    }
    setStore((current) => ({ ...current, cashTransactions: [...current.cashTransactions, { ...entry, account, id: createId() }] }))
  }

  function deleteCashEntry(id) {
    setStore((current) => ({ ...current, cashTransactions: current.cashTransactions.filter((item) => item.id !== id) }))
  }

  function saveLoan(payload, existingId = null) {
    const existing = existingId ? store.loans.find((loan) => loan.id === existingId) : null
    if (existingId && !existing) throw new Error("Data pinjaman tidak ditemukan.")
    const repaid = sum((existing?.repayments || []).map((payment) => payment.amount))
    if (Number(payload.totalAmount) < repaid) throw new Error("Total pinjaman tidak boleh kurang dari jumlah yang sudah dikembalikan.")
    const id = existing?.id || createId()
    const allocations = payload.allocations.map((allocation) => ({ ...allocation, id: allocation.id || createId() }))
    const loan = {
      ...existing,
      id,
      borrowerName: payload.borrowerName.trim(),
      date: payload.date,
      note: payload.note.trim(),
      allocations,
      totalAmount: sum(allocations.map((allocation) => allocation.amount)),
      repayments: existing?.repayments || [],
    }
    const drawMovements = allocations.map((allocation) => {
      const account = settings.accounts[allocation.businessUnit]?.[allocation.accountType] || (allocation.accountType === "cash" ? "Kas" : "Bank")
      const unitName = settings.businessUnits.find((unit) => unit.id === allocation.businessUnit)?.name || allocation.businessUnit
      return {
        id: allocation.cashTransactionId || createId(),
        sourceLoanId: id,
        sourceLoanAllocationId: allocation.id,
        date: loan.date,
        businessUnit: allocation.businessUnit,
        accountType: allocation.accountType,
        account,
        type: "expense",
        amount: Number(allocation.amount),
        category: "Pinjaman",
        reference: loan.borrowerName,
        description: "Pinjaman kepada " + loan.borrowerName,
        paymentMethod: unitName + " · " + account,
      }
    })
    setStore((current) => ({
      ...current,
      loans: existing ? current.loans.map((item) => item.id === id ? loan : item) : [...current.loans, loan],
      cashTransactions: [
        ...current.cashTransactions.filter((entry) => entry.sourceLoanId !== id),
        ...drawMovements,
        ...current.cashTransactions.filter((entry) => entry.sourceLoanRepaymentId && loan.repayments.some((payment) => payment.id === entry.sourceLoanRepaymentId)),
      ],
    }))
  }

  function repayLoan(loanId, payload) {
    const loan = store.loans.find((item) => item.id === loanId)
    if (!loan) throw new Error("Data pinjaman tidak ditemukan.")
    const paid = sum((loan.repayments || []).map((payment) => payment.amount))
    const remaining = Number(loan.totalAmount) - paid
    if (Number(payload.amount) <= 0 || Number(payload.amount) > remaining) throw new Error("Nominal pembayaran harus lebih dari nol dan tidak melebihi sisa pinjaman.")
    const payment = { ...payload, id: createId(), amount: Number(payload.amount) }
    const account = settings.accounts[payment.businessUnit]?.[payment.accountType] || (payment.accountType === "cash" ? "Kas" : "Bank")
    const unitName = settings.businessUnits.find((unit) => unit.id === payment.businessUnit)?.name || payment.businessUnit
    const movement = {
      id: createId(), sourceLoanRepaymentId: payment.id, sourceLoanId: loanId,
      date: payment.date, businessUnit: payment.businessUnit, accountType: payment.accountType,
      account, type: "income", amount: payment.amount, category: "Pengembalian Pinjaman",
      reference: loan.borrowerName, description: "Pengembalian pinjaman dari " + loan.borrowerName,
      paymentMethod: unitName + " · " + account, note: payment.note,
    }
    setStore((current) => ({
      ...current,
      loans: current.loans.map((item) => item.id === loanId ? { ...item, repayments: [...(item.repayments || []), payment] } : item),
      cashTransactions: [...current.cashTransactions, movement],
    }))
  }

  function deleteLoan(id) {
    const loan = store.loans.find((item) => item.id === id)
    if (!loan) return
    const repaymentIds = new Set((loan.repayments || []).map((payment) => payment.id))
    setStore((current) => ({
      ...current,
      loans: current.loans.filter((item) => item.id !== id),
      cashTransactions: current.cashTransactions.filter((entry) => entry.sourceLoanId !== id && !repaymentIds.has(entry.sourceLoanRepaymentId)),
    }))
  }

  const selectedSales = useMemo(() => store.sales.filter((item) => selectedBusinessUnit === "all" || item.businessUnit === selectedBusinessUnit), [store.sales, selectedBusinessUnit])
  const selectedPurchases = useMemo(() => store.purchases.filter((item) => selectedBusinessUnit === "all" || item.businessUnit === selectedBusinessUnit), [store.purchases, selectedBusinessUnit])
  const selectedCash = useMemo(() => store.cashTransactions.filter((item) => selectedBusinessUnit === "all" || item.businessUnit === selectedBusinessUnit), [store.cashTransactions, selectedBusinessUnit])
  const selectedLoans = useMemo(() => (store.loans || []).filter((loan) => selectedBusinessUnit === "all" || (loan.allocations || []).some((allocation) => allocation.businessUnit === selectedBusinessUnit) || (loan.repayments || []).some((payment) => payment.businessUnit === selectedBusinessUnit)), [store.loans, selectedBusinessUnit])

  const dashboardData = useMemo(() => {
    const recent = [
      ...selectedSales.map((item) => ({ ...item, type: "Penjualan", amount: item.total, reference: item.number })),
      ...selectedPurchases.map((item) => ({ ...item, type: "Pembelian", amount: item.total, reference: item.number })),
    ].sort((a, b) => String(b.date).localeCompare(String(a.date)))
    const monthlySales = new Map()
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    const fullMonthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

    selectedSales.forEach((sale) => {
      const match = String(sale.date || "").match(/^(\d{4})-(\d{2})-\d{2}$/)
      if (!match) return

      const month = Number(match[2]) - 1
      if (month < 0 || month > 11) return

      const id = `${match[1]}-${match[2]}`
      monthlySales.set(id, (monthlySales.get(id) || 0) + (Number(sale.total) || 0))
    })

    const salesOverview = monthlySales.size
      ? (() => {
          const monthIds = Array.from(monthlySales.keys()).sort()
          const [startYear, startMonth] = monthIds[0].split("-").map(Number)
          const [endYear, endMonth] = monthIds[monthIds.length - 1].split("-").map(Number)
          const overview = []

          for (let year = startYear, month = startMonth - 1; year < endYear || (year === endYear && month <= endMonth - 1); ) {
            const id = `${year}-${String(month + 1).padStart(2, "0")}`
            overview.push({
              id,
              label: `${monthNames[month]}/${year}`,
              tooltipLabel: `${fullMonthNames[month]} ${year}`,
              value: monthlySales.get(id) || 0,
            })
            month += 1
            if (month === 12) {
              month = 0
              year += 1
            }
          }
          return overview
        })()
      : []
    const byUnit = new Map()
    selectedSales.forEach((sale) => byUnit.set(sale.businessUnit, (byUnit.get(sale.businessUnit) || 0) + sale.total))
    return {
      summary: {
        sales: selectedSales.length ? sum(selectedSales.map((item) => item.total)) : null,
        purchases: selectedPurchases.length ? sum(selectedPurchases.map((item) => item.total)) : null,
        cashAndBank: selectedCash.length ? sum(selectedCash.map((item) => item.type === "income" ? item.amount : -item.amount)) : null,
        receivables: selectedSales.some((item) => item.paymentMethod === "DP")
          ? sum(selectedSales.filter((item) => item.paymentMethod === "DP").map((item) => Number(item.remainingAmount ?? (item.total - (item.downPayment || 0)))))
          : null,
      },
      salesOverview,
      salesByUnit: Array.from(byUnit, ([label, value]) => ({ id: label, label, value })),
      cashFlow: selectedCash.map((item) => ({ ...item, label: item.description, value: item.amount })),
      lowStock: store.products.filter((item) => Number(item.stock) < 0 || (Number(item.stock) > 0 && Number(item.stock) <= Number(item.reorderLevel ?? item.minStock ?? settings.stockLowThreshold))),
      recentTransactions: recent,
    }
  }, [selectedSales, selectedPurchases, selectedCash, store.products, settings.stockLowThreshold])

  const inventoryProducts = useMemo(() => store.products.map((product) => {
    if (product.createdAt) return product
    const references = [...store.purchases, ...store.sales].filter((record) =>
      (record.items || []).some((line) => line.productId === product.id || (line.sku && line.sku === product.sku)),
    ).map((record) => record.date).filter(Boolean).sort()
    return references.length ? { ...product, createdAt: references[0] } : product
  }), [store.products, store.purchases, store.sales])
  const cashPageData = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    const accountTypes = ["cash", "bank"]
    const accounts = settings.businessUnits.flatMap((unit) => accountTypes.map((type) => {
      const rows = store.cashTransactions.filter((item) => item.businessUnit === unit.id && item.accountType === type)
      if (!rows.length) return { businessUnit: unit.id, type, name: settings.accounts[unit.id]?.[type], balance: null, todayIncome: null, todayExpense: null }
      return {
        businessUnit: unit.id, type, name: settings.accounts[unit.id]?.[type],
        balance: sum(rows.map((item) => item.type === "income" ? item.amount : -item.amount)),
        todayIncome: sum(rows.filter((item) => item.date === today && item.type === "income").map((item) => item.amount)),
        todayExpense: sum(rows.filter((item) => item.date === today && item.type === "expense").map((item) => item.amount)),
      }
    }))
    return {
      summary: { balance: store.cashTransactions.length ? sum(store.cashTransactions.map((item) => item.type === "income" ? item.amount : -item.amount)) : null },
      accounts,
      transactions: selectedCash,
    }
  }, [store.cashTransactions, selectedCash, settings])

  const reportData = useMemo(() => ({
    sales: selectedSales,
    purchases: selectedPurchases,
    cashTransactions: selectedCash,
    products: selectedBusinessUnit === "all"
      ? store.products
      : store.products.filter((product) => (product.businessUnitId ?? product.businessUnit) === selectedBusinessUnit),
  }), [selectedSales, selectedPurchases, selectedCash, selectedBusinessUnit, store.products])

  const globalSearchResults = useMemo(() => {
    const query = searchValue.trim().toLocaleLowerCase("id-ID")
    if (!query) return []
    const includes = (...values) => values.filter((value) => value != null && value !== "").some((value) => String(value).toLocaleLowerCase("id-ID").includes(query))
    const results = []
    store.sales.forEach((sale) => { if (includes(sale.number, sale.invoiceNumber, sale.customer, sale.businessUnit, sale.paymentMethod, sale.status, sale.date, sale.total)) results.push({ id: "sale:" + sale.id, type: "Penjualan", title: sale.number || sale.invoiceNumber || "Transaksi penjualan", subtitle: [sale.customer, sale.businessUnit, sale.date].filter(Boolean).join(" · "), page: "sales" }) })
    store.purchases.forEach((item) => { if (includes(item.number, item.invoiceNumber, item.supplier, item.businessUnit, item.paymentMethod, item.status, item.date, item.total)) results.push({ id: "purchase:" + item.id, type: "Pembelian", title: item.number || item.invoiceNumber || "Transaksi pembelian", subtitle: [item.supplier, item.businessUnit, item.date].filter(Boolean).join(" · "), page: "purchases" }) })
    store.products.forEach((item) => { if (includes(item.name, item.sku, item.category, item.businessUnit, item.businessUnitId)) results.push({ id: "product:" + item.id, type: "Produk", title: item.name || item.sku, subtitle: [item.sku, item.businessUnit ?? item.businessUnitId].filter(Boolean).join(" · "), page: "inventory" }) })
    store.customers.forEach((item) => { if (includes(item.name, item.phone, item.email, item.address)) results.push({ id: "customer:" + item.id, type: "Pelanggan", title: item.name, subtitle: [item.phone, item.address].filter(Boolean).join(" · "), page: "customers" }) })
    store.suppliers.forEach((item) => { if (includes(item.name, item.phone, item.email, item.address)) results.push({ id: "supplier:" + item.id, type: "Supplier", title: item.name, subtitle: [item.phone, item.address].filter(Boolean).join(" · "), page: "suppliers" }) })
    store.cashTransactions.forEach((item) => { if (includes(item.description, item.reference, item.category, item.account, item.businessUnit, item.date)) results.push({ id: "cash:" + item.id, type: "Kas & Bank", title: item.description || item.reference || item.category || "Mutasi kas", subtitle: [item.account, item.businessUnit, item.date].filter(Boolean).join(" · "), page: "cash" }) })
    return results.slice(0, 8)
  }, [searchValue, store.sales, store.purchases, store.products, store.customers, store.suppliers, store.cashTransactions])

  function handleSearchResultSelect(result) {
    setSelectedBusinessUnit("all")
    setActiveItem(result.page)
    setSearchValue(result.title || searchValue)
  }

  function renderPage() {
    if (activeItem === "sales") return <SalesPage businessUnits={settings.businessUnits} data={selectedSales} globalSearchValue={searchValue} onCreateTransaction={() => setTransactionDraft({ type: "sale", record: null })} onEditTransaction={(record) => setTransactionDraft({ type: "sale", record })} onSettleTransaction={setSettlementSale} onDeleteTransaction={(id) => deleteTransaction("sale", id)} />
    if (activeItem === "purchases") return <PurchasesPage businessUnits={settings.businessUnits} data={selectedPurchases} globalSearchValue={searchValue} onCreateTransaction={() => setTransactionDraft({ type: "purchase", record: null })} onEditTransaction={(record) => setTransactionDraft({ type: "purchase", record })} onDeleteTransaction={(id) => deleteTransaction("purchase", id)} />
    if (activeItem === "inventory") return <InventoryPage data={inventoryProducts} globalSearchValue={searchValue} businessUnits={settings.businessUnits} stockLowThreshold={settings.stockLowThreshold} onSaveProduct={saveProduct} onDeleteProduct={deleteProduct} />
    if (activeItem === "customers") return <CustomersPage data={store.customers} globalSearchValue={searchValue} onCreateCustomer={saveCustomer} onUpdateCustomer={updateCustomer} onDeleteCustomer={deleteCustomer} />
    if (activeItem === "suppliers") return <SuppliersPage data={store.suppliers} globalSearchValue={searchValue} onCreateSupplier={saveSupplier} onUpdateSupplier={updateSupplier} onDeleteSupplier={deleteSupplier} />
    if (activeItem === "cash") return <CashFlowPage data={cashPageData} globalSearchValue={searchValue} businessUnits={settings.businessUnits} onCreateCashEntry={() => { setCashEntryDraft(null); setIsCashModalOpen(true) }} onEditCashEntry={(entry) => { setCashEntryDraft(entry); setIsCashModalOpen(true) }} onDeleteCashEntry={deleteCashEntry} />
    if (activeItem === "loans") return <LoansPage loans={selectedLoans} businessUnits={settings.businessUnits} accounts={settings.accounts} onSaveLoan={saveLoan} onRepayLoan={repayLoan} onDeleteLoan={deleteLoan} />
    if (activeItem === "reports") return <ReportsPage businessUnits={settings.businessUnits} data={reportData} selectedBusinessUnit={selectedBusinessUnit} onBusinessUnitChange={setSelectedBusinessUnit} />
    if (activeItem === "settings") return <SettingPage settings={settings} storeData={store} onSaveSettings={saveSettings} onRestoreData={restoreBackup} onLogout={onLogout} />
    return <DashboardPage businessUnits={settings.businessUnits} data={dashboardData} selectedBusinessUnit={selectedBusinessUnit} onCreateTransaction={() => setTransactionDraft({ type: "sale", record: null })} />
  }

  if (!isCloudReady) return <div className="app-cloud-loading">Menghubungkan data toko…</div>

  return (
    <div className={"app-layout " + (isDarkMode ? "app-layout--dark " : "") + (isSidebarCollapsed ? "app-layout--collapsed" : "")} data-theme={isDarkMode ? "dark" : "light"}>
      {cloudSyncError && <div className="app-cloud-sync-error" role="alert">Sinkronisasi Supabase belum berhasil: {cloudSyncError}</div>}
      {isMobileNavOpen && <button className="sidebar-backdrop" type="button" aria-label="Tutup menu navigasi" onClick={() => setIsMobileNavOpen(false)} />}
      <Sidebar storeProfile={settings.storeProfile} businessUnits={settings.businessUnits} activeItem={activeItem} onNavigate={(item) => { setActiveItem(item); setIsMobileNavOpen(false) }} selectedBusinessUnit={selectedBusinessUnit} onBusinessUnitChange={setSelectedBusinessUnit} onCollapsedChange={setIsSidebarCollapsed} isMobileOpen={isMobileNavOpen} />
      <div className="app-layout__main">
        <TopBar onMenuToggle={() => setIsMobileNavOpen((open) => !open)} onLogout={onLogout} title={pageTitles[activeItem] || "Dashboard"} searchValue={searchValue} onSearchChange={setSearchValue} searchResults={globalSearchResults} onSearchResultSelect={handleSearchResultSelect} onNavigate={setActiveItem} isDarkMode={isDarkMode} onThemeToggle={() => setIsDarkMode((current) => !current)} userName="Admin" userRole="Administrator" userInitials="TN" />
        <main className="app-layout__content">{renderPage()}</main>
      </div>
      {transactionDraft && <TransactionFormModal key={transactionDraft.record?.id || transactionDraft.type} initialType={transactionDraft.type} initialTransaction={transactionDraft.record} isOpen onClose={() => setTransactionDraft(null)} onSave={(payload) => saveTransaction(payload, transactionDraft.record)} businessUnits={settings.businessUnits} products={store.products} purchases={store.purchases} customers={store.customers} suppliers={store.suppliers} />}
      <CashEntryModal businessUnits={settings.businessUnits} isOpen={isCashModalOpen} initialEntry={cashEntryDraft} onClose={() => { setIsCashModalOpen(false); setCashEntryDraft(null) }} onSave={saveCashEntry} />
      {settlementSale && <SettlementModal sale={settlementSale} onClose={() => setSettlementSale(null)} onSave={saveSettlement} />}
    </div>
  )
}

export default AppLayout
