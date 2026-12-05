import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { routes } from "../config/routes";
import { apiClient } from "../config/api";
import type { OrganRegistryEntry } from "../types/analysis";

export function Hero() {
  return <section className="mx-auto max-w-5xl px-5 pb-10 pt-20 sm:pt-28"><motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}><h1 className="max-w-3xl text-5xl font-black tracking-tight text-ink dark:text-white sm:text-6xl">Medical image review workspace.</h1><p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600 dark:text-slate-300">Upload an image, review a model result, and keep every finding clearly separate from a diagnosis.</p><Link to={routes.dashboard} className="mt-8 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 font-bold text-white transition hover:bg-teal-800">Open workspace <ArrowRight size={18} /></Link></motion.div></section>;
}

export function FeatureCards() { return null; }

export function SupportedOrgans() {
  const [organs, setOrgans] = useState<OrganRegistryEntry[]>([]);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  useEffect(() => {
    Promise.all([apiClient.get<OrganRegistryEntry[]>("/organs"), apiClient.get<Array<{ organ: string; status: string }>>("/health")])
      .then(([registry, health]) => { setOrgans(registry.data); setStatuses(Object.fromEntries(health.data.map((item) => [item.organ, item.status]))); })
      .catch(() => {});
  }, []);
  return <section className="mx-auto max-w-5xl px-5 py-10"><h2 className="text-2xl font-bold text-slate-900 dark:text-white">Organ services</h2><div className="mt-5 grid gap-3 sm:grid-cols-2">{organs.map((entry) => <div key={entry.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><div><p className="font-bold">{entry.label}</p><p className="mt-1 text-sm text-slate-500">{entry.task}</p></div>{entry.status === "coming_soon" ? <span className="text-sm font-bold text-amber-700">Coming soon</span> : <span className={`h-2.5 w-2.5 rounded-full ${statuses[entry.id] === "up" ? "bg-emerald-500" : statuses[entry.id] === "down" ? "bg-red-600" : "bg-slate-400"}`} title={statuses[entry.id] ?? "Checking"} />}</div>)}</div></section>;
}

export function HowItWorks() { return null; }
