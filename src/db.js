import { useState, useEffect, useCallback } from 'react'
import { supabase } from './supabaseClient'

export function useLoans(userId) {
  const [loans, setLoans] = useState([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    if (!supabase || !userId) { setLoading(false); return }
    const { data } = await supabase
      .from('loans').select('*').eq('user_id', userId).order('created_at', { ascending: false })
    if (data) setLoans(data.map(r => ({
      id: r.id, name: r.name, phone: r.phone || '', address: r.address || '',
      date: r.date, dueDate: r.due_date || '', amount: Number(r.amount),
      rate: Number(r.rate), interestType: r.interest_type,
      category: r.category || 'Personal', notes: r.notes || '', createdAt: r.created_at,
    })))
    setLoading(false)
  }, [userId])

  useEffect(() => { fetch() }, [fetch])

  const add = useCallback(async (f) => {
    if (!supabase) return false
    const { error } = await supabase.from('loans').insert({
      name: f.name, phone: f.phone || '', address: f.address || '', date: f.date,
      due_date: f.dueDate || null, amount: parseFloat(f.amount), rate: parseFloat(f.rate),
      interest_type: f.interestType, category: f.category || 'Personal',
      notes: f.notes || '', user_id: userId,
    })
    if (!error) await fetch()
    return !error
  }, [userId, fetch])

  const update = useCallback(async (id, f) => {
    if (!supabase) return false
    const { error } = await supabase.from('loans').update({
      name: f.name, phone: f.phone || '', address: f.address || '', date: f.date,
      due_date: f.dueDate || null, amount: parseFloat(f.amount), rate: parseFloat(f.rate),
      interest_type: f.interestType, category: f.category || 'Personal', notes: f.notes || '',
    }).eq('id', id).eq('user_id', userId)
    if (!error) await fetch()
    return !error
  }, [userId, fetch])

  const remove = useCallback(async (id) => {
    if (!supabase) return false
    const { error } = await supabase.from('loans').delete().eq('id', id).eq('user_id', userId)
    if (!error) await fetch()
    return !error
  }, [userId, fetch])

  return { loans, loading, add, update, remove, refetch: fetch }
}

export function usePayments(userId) {
  const [payments, setPayments] = useState({})
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    if (!supabase || !userId) { setLoading(false); return }
    const { data } = await supabase
      .from('payments').select('*').eq('user_id', userId).order('created_at', { ascending: true })
    if (data) {
      const g = {}
      data.forEach(r => {
        if (!g[r.loan_id]) g[r.loan_id] = []
        g[r.loan_id].push({ id: r.id, amount: Number(r.amount), date: r.date, note: r.note || '', createdAt: r.created_at })
      })
      setPayments(g)
    }
    setLoading(false)
  }, [userId])

  useEffect(() => { fetch() }, [fetch])

  const add = useCallback(async (loanId, f) => {
    if (!supabase) return false
    const { error } = await supabase.from('payments').insert({
      loan_id: loanId, amount: parseFloat(f.amount), date: f.date, note: f.note || '', user_id: userId,
    })
    if (!error) await fetch()
    return !error
  }, [userId, fetch])

  const remove = useCallback(async (id) => {
    if (!supabase) return false
    const { error } = await supabase.from('payments').delete().eq('id', id).eq('user_id', userId)
    if (!error) await fetch()
    return !error
  }, [userId, fetch])

  return { payments, loading, add, remove, refetch: fetch }
}
