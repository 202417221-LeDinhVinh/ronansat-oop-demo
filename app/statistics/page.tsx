"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Trophy,
  BarChart3,
  TrendingUp,
  Award,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Area,
  AreaChart,
  LabelList,
  Legend,
} from "recharts";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { StatCard } from "@/components/ui/StatCard";
import { Button } from "@/components/ui/Button";
import { TableSkeleton, CardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import api from "@/lib/axios";

interface ScoreTrendPoint {
  date: string;
  score: number;
  testTitle?: string;
  mode?: string;
}

interface SectionalTrendPoint {
  attemptId: string;
  testTitle: string;
  section: string;
  module?: number;
  date: string;
  score: number;
}

interface SectionAccuracy {
  section: string;
  correct: number;
  total: number;
  percentage: number;
}

interface SkillPerformance {
  domain: string;
  skill: string;
  accuracy: number;
  questionsAnswered: number;
}

interface HeatmapItem {
  date: string;
  count: number;
}

interface CategoryStat {
  label: string;
  section?: string;
  domain?: string;
  correct: number;
  wrong: number;
  omitted: number;
  total: number;
  accuracy: number;
}

interface AnalyticsTotals {
  answered: number;
  correct: number;
  wrong: number;
  omitted: number;
  totalQuestions: number;
  accuracy: number;
}

interface StudyHourCell {
  dow: number;
  hour: number;
  count: number;
}

interface WeeklyTrendPoint {
  week: string;
  total: number;
  correct: number;
  wrong: number;
  omitted: number;
  accuracy: number;
}

interface ScoreBucket {
  label: string;
  min: number;
  max: number;
  count: number;
}

interface WeakSkillRow {
  section: string;
  domain: string;
  skill: string;
  total: number;
  correct: number;
  wrong: number;
  omitted: number;
}

interface DifficultyMissRow {
  difficulty: string;
  total: number;
  wrong: number;
  omitted: number;
}

interface SkillMasteryEntry {
  section: string;
  domain: string;
  skill: string;
  correct: number;
  total: number;
  rawAccuracy: number;
  mastery: number;
  weight: number;
  pointGain: number;
}

interface MasteryProjection {
  projectedTotal: number;
  readingAndWriting: number;
  math: number;
}

interface MasteryBlock {
  hasData: boolean;
  skills: SkillMasteryEntry[];
  projection: MasteryProjection | null;
}

interface AnalyticsSnapshot {
  totalTestsTaken: number;
  totalFullLengthTaken?: number;
  totalSectionalTaken?: number;
  highestScore: number;
  latestScore: number;
  averageScore: number;
  latestSectionalScore?: number;
  averageSectionalScore?: number;
  questionsAnswered: number;
  scoreTrend: ScoreTrendPoint[];
  sectionalTrend?: SectionalTrendPoint[];
  sectionAccuracy: SectionAccuracy[];
  strongestSkills: SkillPerformance[];
  weakestSkills: SkillPerformance[];
  activityHeatmap: HeatmapItem[];
  totals?: AnalyticsTotals;
  byDomain?: CategoryStat[];
  bySkill?: CategoryStat[];
  byDifficulty?: CategoryStat[];
  studyHeatmap?: StudyHourCell[];
  avgPerDay?: number;
  weeklyTrend?: WeeklyTrendPoint[];
  scoreDistribution?: ScoreBucket[];
  weakSkills?: WeakSkillRow[];
  difficultyMisses?: DifficultyMissRow[];
  mastery?: MasteryBlock;
}

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function StatBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-ink-fg/[0.08]">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.min(100, Math.max(value, value > 0 ? 5 : 0))}%`, backgroundColor: color }}
      />
    </div>
  );
}

export default function StatisticsPage() {
  const [data, setData] = useState<AnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStatistics = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get("/api/statistics");
      setData(res.data?.statistics || null);
    } catch (err: any) {
      console.error("Failed to load statistics:", err);
      setError("Failed to load performance analytics. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatistics();
  }, []);

  // Compute 12-week (84 days) Activity Heatmap Grid
  const heatmapGrid = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const countMap = new Map<string, number>();
    if (data?.activityHeatmap) {
      data.activityHeatmap.forEach((item) => {
        countMap.set(item.date, item.count);
      });
    }

    // 12 weeks = 84 days
    const days = Array.from({ length: 84 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (83 - i));
      const key = d.toISOString().split("T")[0];
      const count = countMap.get(key) || 0;
      return {
        date: d,
        dateKey: key,
        count,
      };
    });

    return days;
  }, [data]);

  const allSkills = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, SkillPerformance>();
    [...(data.strongestSkills || []), ...(data.weakestSkills || [])].forEach((s) => {
      if (!map.has(s.skill)) {
        map.set(s.skill, s);
      }
    });
    return Array.from(map.values()).sort((a, b) => b.accuracy - a.accuracy);
  }, [data]);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Performance Analytics" description="Loading metrics..." />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <TableSkeleton rows={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Performance Analytics" />
        <div className="p-4 rounded-[var(--ui-radius)] bg-[#fdede8] border border-[#f8c4b4] text-[#ab3d19] text-sm flex items-center justify-between">
          <span>{error || "Could not load statistics."}</span>
          <Button variant="secondary" size="sm" onClick={fetchStatistics}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const chartData = (data.scoreTrend || []).map((pt) => ({
    date: pt.date ? pt.date.slice(5) : "",
    score: pt.score,
    testTitle: pt.testTitle,
  }));

  const barData = (data.sectionAccuracy || []).map((sec) => ({
    name: sec.section === "Reading and Writing" ? "Reading & Writing" : "Math",
    accuracy: sec.percentage,
    correct: sec.correct,
    total: sec.total,
  }));

  const totals = data.totals;
  const hasTotals = !!totals && (totals.totalQuestions ?? 0) > 0;
  const difficultyStats = data.byDifficulty ?? [];
  const domainStats = data.byDomain ?? [];
  const weakSkillRows = data.weakSkills ?? [];
  const weeklyTrend = data.weeklyTrend ?? [];
  const scoreBuckets = data.scoreDistribution ?? [];
  const studyCells = data.studyHeatmap ?? [];
  const mastery = data.mastery;
  const masterySkills = mastery?.skills ?? [];

  const studyCellMap = new Map<string, number>();
  studyCells.forEach((cell) => {
    studyCellMap.set(`${cell.dow}-${cell.hour}`, cell.count);
  });

  const weeklyChartData = weeklyTrend.map((week) => ({
    ...week,
    weekLabel: week.week ? week.week.slice(5) : "",
  }));

  const hasScoreBuckets = scoreBuckets.some((bucket) => bucket.count > 0);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Page Header */}
      <PageHeader
        title="Performance Analytics & Statistics"
        description="Detailed score trajectory, sectional accuracy benchmarks, and skill mastery breakdowns."
        badge={<Badge variant="brand">{data.totalTestsTaken} Tests Logged</Badge>}
      />

      {/* 4 Key Stat Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Highest Scaled Score"
          value={data.highestScore >= 400 ? data.highestScore : "—"}
          sublabel="Full-Length (400-1600)"
          icon={<Trophy className="w-4 h-4" />}
        />
        <StatCard
          label="Average Score"
          value={data.averageScore >= 400 ? data.averageScore : "—"}
          sublabel={`Across ${data.totalFullLengthTaken ?? data.totalTestsTaken} full exams`}
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <StatCard
          label="Latest Scaled Score"
          value={data.latestScore >= 400 ? data.latestScore : "—"}
          sublabel="Full-Length (400-1600)"
          icon={<Award className="w-4 h-4" />}
        />
        <StatCard
          label="Questions Answered"
          value={data.questionsAnswered || 0}
          sublabel="Total practice volume"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
      </div>

      {/* Score Overview Panel */}
      <section className="workbook-panel overflow-hidden">
        <div className="border-b border-border-strong bg-paper-bg px-5 py-4">
          <h2 className="font-display text-xl font-black tracking-tight text-ink-fg">
            Score Overview
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Outcome split across all in-scope questions from submitted attempts
          </p>
        </div>
        <div className="p-5 bg-surface-white">
          {hasTotals && totals ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-[var(--ui-radius-sm)] border border-border bg-paper-bg">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-success">
                  Correct
                </p>
                <p className="mt-1 font-display text-2xl font-black text-success tabular-nums">
                  {totals.correct}
                </p>
              </div>
              <div className="p-4 rounded-[var(--ui-radius-sm)] border border-border bg-paper-bg">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-danger">
                  Wrong
                </p>
                <p className="mt-1 font-display text-2xl font-black text-danger tabular-nums">
                  {totals.wrong}
                </p>
              </div>
              <div className="p-4 rounded-[var(--ui-radius-sm)] border border-border bg-paper-bg">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                  Omitted
                </p>
                <p className="mt-1 font-display text-2xl font-black text-ink-muted tabular-nums">
                  {totals.omitted}
                </p>
              </div>
              <div className="p-4 rounded-[var(--ui-radius-sm)] border border-border bg-paper-bg">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                  Overall Accuracy
                </p>
                <p className="mt-1 font-display text-2xl font-black text-brand-strong tabular-nums">
                  {totals.accuracy}%
                </p>
                <div className="mt-2">
                  <StatBar
                    value={totals.accuracy}
                    color={
                      totals.accuracy >= 75
                        ? "var(--color-success)"
                        : totals.accuracy >= 50
                        ? "var(--color-brand)"
                        : "var(--color-danger)"
                    }
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-ink-muted">
                  {totals.answered} answered · {totals.totalQuestions} total
                </p>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-ink-muted">
              No scored questions yet. Submit a practice test to see your outcome breakdown.
            </div>
          )}
        </div>
      </section>

      {/* Difficulty Accuracy + Score Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="workbook-panel overflow-hidden">
          <div className="border-b border-border-strong bg-paper-bg px-5 py-4">
            <h2 className="font-display text-xl font-black tracking-tight text-ink-fg">
              Accuracy by Difficulty
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Correct / wrong / omitted split for easy, medium, and hard questions
            </p>
          </div>
          <div className="p-5 bg-surface-white">
            {difficultyStats.length > 0 ? (
              <div className="space-y-4">
                {difficultyStats.map((row) => (
                  <div key={row.label} className="flex items-center gap-3">
                    <span className="w-16 text-xs font-bold capitalize text-ink-fg">
                      {row.label}
                    </span>
                    <div className="flex-1">
                      <StatBar
                        value={row.accuracy}
                        color={
                          row.accuracy >= 75
                            ? "var(--color-success)"
                            : row.accuracy >= 50
                            ? "var(--color-brand)"
                            : "var(--color-danger)"
                        }
                      />
                    </div>
                    <span className="w-11 text-right font-mono font-bold text-xs tabular-nums text-ink-fg">
                      {row.accuracy}%
                    </span>
                    <span className="w-24 text-right font-mono text-[11px] tabular-nums text-ink-muted">
                      {row.correct}/{row.wrong}/{row.omitted}
                    </span>
                  </div>
                ))}
                <p className="text-[11px] text-ink-muted pt-1">
                  Counts shown as correct / wrong / omitted.
                </p>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-ink-muted">
                No difficulty data yet. Complete practice tests to see the split.
              </div>
            )}
          </div>
        </section>

        <section className="workbook-panel overflow-hidden">
          <div className="border-b border-border-strong bg-paper-bg px-5 py-4">
            <h2 className="font-display text-xl font-black tracking-tight text-ink-fg">
              Score Distribution
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Full-length scaled scores in 100-point buckets (400–1600)
            </p>
          </div>
          <div className="p-5 bg-surface-white">
            <div className="h-56 w-full">
              {hasScoreBuckets ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scoreBuckets} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid
                      stroke="var(--color-ink-fg)"
                      strokeOpacity={0.07}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 9, fontWeight: 600, fill: "var(--color-ink-muted)" }}
                      tickLine={false}
                      axisLine={{ stroke: "var(--color-border)" }}
                      interval={0}
                      angle={-35}
                      textAnchor="end"
                      height={48}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 10, fontWeight: 600, fill: "var(--color-ink-muted)" }}
                      tickLine={false}
                      axisLine={{ stroke: "var(--color-border)" }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--color-surface-white)",
                        borderColor: "var(--color-border)",
                        borderRadius: "var(--ui-radius-sm)",
                        fontSize: "12px",
                        boxShadow: "var(--ui-shadow)",
                        fontWeight: 600,
                      }}
                      formatter={(val: any) => [`${val} attempts`, "Count"]}
                    />
                    <Bar
                      dataKey="count"
                      fill="var(--color-brand)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={40}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-ink-muted">
                  No full-length scores recorded yet
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Charts Grid: Score Trend + Section Accuracy */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Score Trend Line Chart */}
        <section className="workbook-panel overflow-hidden flex flex-col justify-between">
          <div className="border-b border-border-strong bg-paper-bg px-5 py-4">
            <h2 className="font-display text-xl font-black tracking-tight text-ink-fg">
              Full-Length Score Trend
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Scaled total score trajectory across attempts (400–1600 scale)
            </p>
          </div>

          <div className="p-5 bg-surface-white">
            <div className="h-64 w-full">
              {chartData.length >= 2 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="statScoreGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--color-brand)" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="var(--color-brand)" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      stroke="var(--color-ink-fg)"
                      strokeOpacity={0.07}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fontWeight: 600, fill: "var(--color-ink-muted)" }}
                      tickLine={false}
                      axisLine={{ stroke: "var(--color-border)" }}
                    />
                    <YAxis
                      domain={[400, 1600]}
                      ticks={[400, 800, 1200, 1600]}
                      tick={{ fontSize: 10, fontWeight: 600, fill: "var(--color-ink-muted)" }}
                      tickLine={false}
                      axisLine={{ stroke: "var(--color-border)" }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--color-surface-white)",
                        borderColor: "var(--color-border)",
                        borderRadius: "var(--ui-radius-sm)",
                        fontSize: "12px",
                        boxShadow: "var(--ui-shadow)",
                        fontWeight: 600,
                      }}
                      formatter={(val: any) => [`${val} pts`, "Score"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="var(--color-brand-strong)"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#statScoreGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-ink-muted">
                  Take at least 2 full-length tests to visualize score trend
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section Accuracy Bar Chart */}
        <section className="workbook-panel overflow-hidden flex flex-col justify-between">
          <div className="border-b border-border-strong bg-paper-bg px-5 py-4">
            <h2 className="font-display text-xl font-black tracking-tight text-ink-fg">
              Section Accuracy (%)
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Benchmark comparison between Reading &amp; Writing and Math
            </p>
          </div>

          <div className="p-5 bg-surface-white">
            <div className="h-64 w-full">
              {barData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 24, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid
                      stroke="var(--color-ink-fg)"
                      strokeOpacity={0.07}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fontWeight: 600, fill: "var(--color-ink-muted)" }}
                      tickLine={false}
                      axisLine={{ stroke: "var(--color-border)" }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      ticks={[0, 25, 50, 75, 100]}
                      tick={{ fontSize: 10, fontWeight: 600, fill: "var(--color-ink-muted)" }}
                      tickLine={false}
                      axisLine={{ stroke: "var(--color-border)" }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--color-surface-white)",
                        borderColor: "var(--color-border)",
                        borderRadius: "var(--ui-radius-sm)",
                        fontSize: "12px",
                        boxShadow: "var(--ui-shadow)",
                        fontWeight: 600,
                      }}
                      formatter={(val: any, _name: any, item: any) => [
                        `${val}% (${item.payload.correct} / ${item.payload.total} questions)`,
                        "Accuracy",
                      ]}
                    />
                    <Bar
                      dataKey="accuracy"
                      fill="var(--color-brand)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={56}
                    >
                      <LabelList
                        dataKey="accuracy"
                        position="top"
                        formatter={(val: any) => `${val}%`}
                        style={{ fontSize: "11px", fontWeight: 700, fill: "var(--color-ink-fg)" }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-ink-muted">
                  No section attempts recorded yet
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* DOMAIN & SKILL ACCURACY TABLE WITH MINI BARS */}
      <section className="workbook-panel overflow-hidden">
        <div className="border-b border-border-strong bg-paper-bg px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-black tracking-tight text-ink-fg">
              Domain &amp; Skill Accuracy
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Benchmark breakdown across Digital SAT domains and skills with mini progress bars
            </p>
          </div>
          {allSkills.length > 0 && (
            <Badge variant="brand">{allSkills.length} Skills Measured</Badge>
          )}
        </div>

        {allSkills.length > 0 ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-52">Domain</TableHead>
                  <TableHead>Skill</TableHead>
                  <TableHead className="w-56">Accuracy &amp; Progress</TableHead>
                  <TableHead className="w-28 text-right">Answered</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allSkills.map((item, idx) => (
                  <TableRow key={idx} className="hover:bg-canvas/50">
                    <TableCell className="font-semibold text-xs text-ink-muted whitespace-nowrap">
                      {item.domain}
                    </TableCell>
                    <TableCell className="font-bold text-xs text-ink-fg">
                      {item.skill}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex-1">
                          <StatBar
                            value={item.accuracy}
                            color={
                              item.accuracy >= 75
                                ? "var(--color-success)"
                                : item.accuracy >= 50
                                ? "var(--color-brand)"
                                : "var(--color-danger)"
                            }
                          />
                        </div>
                        <span className="font-mono font-bold text-xs tabular-nums text-ink-fg w-12 text-right">
                          {item.accuracy}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold text-ink-muted">
                      {item.questionsAnswered}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-ink-muted">
            Complete practice tests to generate domain and skill accuracy data.
          </div>
        )}
      </section>

      {/* Domain Accuracy Table */}
      <section className="workbook-panel overflow-hidden">
        <div className="border-b border-border-strong bg-paper-bg px-5 py-4">
          <h2 className="font-display text-xl font-black tracking-tight text-ink-fg">
            Domain Accuracy
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Correct, wrong, and omitted counts grouped by section and domain
          </p>
        </div>
        {domainStats.length > 0 ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-44">Section</TableHead>
                  <TableHead>Domain</TableHead>
                  <TableHead className="w-20 text-right">Correct</TableHead>
                  <TableHead className="w-20 text-right">Wrong</TableHead>
                  <TableHead className="w-20 text-right">Omitted</TableHead>
                  <TableHead className="w-56">Accuracy</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {domainStats.map((row, idx) => (
                  <TableRow key={`${row.section || "any"}-${row.label}-${idx}`} className="hover:bg-canvas/50">
                    <TableCell className="text-xs font-semibold text-ink-muted whitespace-nowrap">
                      {row.section || "—"}
                    </TableCell>
                    <TableCell className="text-xs font-bold text-ink-fg">{row.label}</TableCell>
                    <TableCell className="text-right font-mono text-xs text-success tabular-nums">
                      {row.correct}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-danger tabular-nums">
                      {row.wrong}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-ink-muted tabular-nums">
                      {row.omitted}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex-1">
                          <StatBar
                            value={row.accuracy}
                            color={
                              row.accuracy >= 75
                                ? "var(--color-success)"
                                : row.accuracy >= 50
                                ? "var(--color-brand)"
                                : "var(--color-danger)"
                            }
                          />
                        </div>
                        <span className="font-mono font-bold text-xs tabular-nums text-ink-fg w-12 text-right">
                          {row.accuracy}%
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-ink-muted">
            Complete practice tests to generate domain accuracy data.
          </div>
        )}
      </section>

      {/* Weakest Skills by Misses Table */}
      <section className="workbook-panel overflow-hidden">
        <div className="border-b border-border-strong bg-paper-bg px-5 py-4">
          <h2 className="font-display text-xl font-black tracking-tight text-ink-fg">
            Weakest Skills by Misses
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Top skills ranked by wrong answer count, then total volume
          </p>
        </div>
        {weakSkillRows.length > 0 ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-44">Section</TableHead>
                  <TableHead className="w-48">Domain</TableHead>
                  <TableHead>Skill</TableHead>
                  <TableHead className="w-20 text-right">Wrong</TableHead>
                  <TableHead className="w-20 text-right">Omitted</TableHead>
                  <TableHead className="w-20 text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {weakSkillRows.map((row, idx) => (
                  <TableRow key={`${row.section}-${row.domain}-${row.skill}-${idx}`} className="hover:bg-canvas/50">
                    <TableCell className="text-xs font-semibold text-ink-muted whitespace-nowrap">
                      {row.section}
                    </TableCell>
                    <TableCell className="text-xs font-semibold text-ink-muted">
                      {row.domain}
                    </TableCell>
                    <TableCell className="text-xs font-bold text-ink-fg">{row.skill}</TableCell>
                    <TableCell className="text-right font-mono text-xs font-bold text-danger tabular-nums">
                      {row.wrong}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-ink-muted tabular-nums">
                      {row.omitted}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold text-ink-fg tabular-nums">
                      {row.total}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-ink-muted">
            Complete practice tests to identify your weakest skills.
          </div>
        )}
      </section>

      {/* When You Study: dow x hour Heatmap */}
      <section className="workbook-panel overflow-hidden">
        <div className="border-b border-border-strong bg-paper-bg px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-black tracking-tight text-ink-fg">
              When You Study
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Answers recorded by day of week and hour (GMT+7)
            </p>
          </div>
          <Badge variant="brand">
            {(data.avgPerDay ?? 0).toFixed(1)} answers / active day
          </Badge>
        </div>
        <div className="p-5 bg-surface-white overflow-x-auto">
          {studyCells.length > 0 ? (
            <div className="space-y-1.5 min-w-[560px]">
              {DAY_LABELS.map((dayLabel, dow) => (
                <div key={dow} className="flex items-center gap-2">
                  <span className="w-8 text-[10px] font-bold uppercase text-ink-muted">
                    {dayLabel}
                  </span>
                  <div
                    className="grid gap-1 flex-1"
                    style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}
                  >
                    {Array.from({ length: 24 }, (_, hour) => {
                      const count = studyCellMap.get(`${dow}-${hour}`) ?? 0;
                      let colorClass = "bg-[#e7e3dd]/60";
                      if (count === 1) colorClass = "bg-brand-tint border border-[#ecd49d]";
                      else if (count === 2) colorClass = "bg-[#f5e2b8]";
                      else if (count >= 3) colorClass = "bg-[#e0b354]";
                      return (
                        <div
                          key={hour}
                          title={`${count} answers on ${dayLabel} ${String(hour).padStart(2, "0")}:00–${String(hour + 1).padStart(2, "0")}:00 (GMT+7)`}
                          className={`h-3.5 rounded-xs transition-colors ${colorClass}`}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-ink-muted">
              No answered questions yet. Your study-time pattern will appear here.
            </div>
          )}
        </div>
      </section>

      {/* Weekly Practice Chart */}
      <section className="workbook-panel overflow-hidden">
        <div className="border-b border-border-strong bg-paper-bg px-5 py-4">
          <h2 className="font-display text-xl font-black tracking-tight text-ink-fg">
            Weekly Practice
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Stacked correct, wrong, and omitted answers per GMT+7 week
          </p>
        </div>
        <div className="p-5 bg-surface-white">
          <div className="h-64 w-full">
            {weeklyChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid
                    stroke="var(--color-ink-fg)"
                    strokeOpacity={0.07}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="weekLabel"
                    tick={{ fontSize: 10, fontWeight: 600, fill: "var(--color-ink-muted)" }}
                    tickLine={false}
                    axisLine={{ stroke: "var(--color-border)" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 10, fontWeight: 600, fill: "var(--color-ink-muted)" }}
                    tickLine={false}
                    axisLine={{ stroke: "var(--color-border)" }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-surface-white)",
                      borderColor: "var(--color-border)",
                      borderRadius: "var(--ui-radius-sm)",
                      fontSize: "12px",
                      boxShadow: "var(--ui-shadow)",
                      fontWeight: 600,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="correct" stackId="practice" fill="var(--color-success)" maxBarSize={48} />
                  <Bar dataKey="wrong" stackId="practice" fill="var(--color-danger)" maxBarSize={48} />
                  <Bar
                    dataKey="omitted"
                    stackId="practice"
                    fill="var(--color-ink-muted)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-ink-muted">
                No weekly practice data yet
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Skill Mastery Deep-Dive */}
      <section className="workbook-panel overflow-hidden">
        <div className="border-b border-border-strong bg-paper-bg px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-black tracking-tight text-ink-fg">
              Skill Mastery Deep-Dive
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Difficulty-weighted mastery estimate and projected score gain at 85% mastery
            </p>
          </div>
          {mastery?.hasData && mastery.projection && (
            <Badge variant="brand">
              Projected {mastery.projection.projectedTotal} · R&amp;W{" "}
              {mastery.projection.readingAndWriting} · Math {mastery.projection.math}
            </Badge>
          )}
        </div>
        {mastery?.hasData && masterySkills.length > 0 ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Skill</TableHead>
                  <TableHead className="w-52">Domain</TableHead>
                  <TableHead className="w-32 text-right">Raw Accuracy</TableHead>
                  <TableHead className="w-44">Mastery</TableHead>
                  <TableHead className="w-32 text-right">Projected Gain</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {masterySkills.map((entry, idx) => {
                  const masteryPct = Math.round(entry.mastery * 100);
                  const rawPct = Math.round(entry.rawAccuracy * 100);
                  return (
                    <TableRow key={`${entry.section}-${entry.domain}-${entry.skill}-${idx}`} className="hover:bg-canvas/50">
                      <TableCell className="text-xs font-bold text-ink-fg">
                        {entry.skill}
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-ink-muted">
                        {entry.domain}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums text-ink-muted">
                        {rawPct}%
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex-1">
                            <StatBar
                              value={masteryPct}
                              color={
                                masteryPct >= 75
                                  ? "var(--color-success)"
                                  : masteryPct >= 50
                                  ? "var(--color-brand)"
                                  : "var(--color-danger)"
                              }
                            />
                          </div>
                          <span className="font-mono font-bold text-xs tabular-nums text-ink-fg w-12 text-right">
                            {masteryPct}%
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-bold tabular-nums text-ink-fg">
                        {entry.pointGain > 0 ? `+${entry.pointGain} pts` : "0 pts"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-ink-muted">
            Answered questions with skill metadata are needed for mastery projections.
          </div>
        )}
      </section>

      {/* Sectional Drills History (200-800 scale) */}
      {data.sectionalTrend && data.sectionalTrend.length > 0 && (
        <section className="workbook-panel overflow-hidden">
          <div className="border-b border-border-strong bg-paper-bg px-5 py-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-black tracking-tight text-ink-fg">
                Targeted Sectional Drills (200–800 Scale)
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Focused modular practice scores
              </p>
            </div>
            <Badge variant="info">{data.sectionalTrend.length} Drills</Badge>
          </div>

          <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {data.sectionalTrend.map((sec, idx) => (
              <div
                key={sec.attemptId || idx}
                className="p-3.5 rounded-[var(--ui-radius-sm)] bg-paper-bg border border-border flex items-center justify-between"
              >
                <div>
                  <span className="text-xs font-bold text-ink-fg block truncate">
                    {sec.section}
                  </span>
                  <span className="text-[11px] text-ink-muted block mt-0.5">
                    Module {sec.module || 1} · {sec.date ? sec.date.slice(5) : ""}
                  </span>
                </div>
                <div className="text-right shrink-0 ml-3">
                  <span className="text-lg font-display font-black text-ink-fg block tabular-nums leading-none">
                    {sec.score}
                  </span>
                  <span className="text-[10px] font-bold text-ink-muted block mt-0.5">
                    / 800
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 12-WEEK ACTIVITY HEATMAP (84 DAYS) */}
      <section className="workbook-panel overflow-hidden">
        <div className="border-b border-border-strong bg-paper-bg px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-black tracking-tight text-ink-fg flex items-center gap-2">
              <Calendar className="w-4 h-4 text-brand-strong" />
              <span>Practice Activity Heatmap</span>
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Daily test sessions logged over the last 12 weeks (84 days)
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-ink-muted font-medium">
            <span>Less</span>
            <div className="w-3 h-3 rounded-xs bg-[#e7e3dd]/60" />
            <div className="w-3 h-3 rounded-xs bg-brand-tint border border-[#ecd49d]" />
            <div className="w-3 h-3 rounded-xs bg-[#f5e2b8]" />
            <div className="w-3 h-3 rounded-xs bg-[#e0b354]" />
            <span>More</span>
          </div>
        </div>

        <div className="p-5 overflow-x-auto">
          <div className="grid grid-flow-col grid-rows-7 gap-1.5 min-w-[640px]">
            {heatmapGrid.map((day) => {
              let colorClass = "bg-[#e7e3dd]/60";
              if (day.count === 1) colorClass = "bg-brand-tint border border-[#ecd49d]";
              else if (day.count === 2) colorClass = "bg-[#f5e2b8]";
              else if (day.count >= 3) colorClass = "bg-[#e0b354]";

              return (
                <div
                  key={day.dateKey}
                  title={`${day.count} test attempts on ${day.dateKey}`}
                  className={`w-3.5 h-3.5 rounded-xs transition-colors ${colorClass}`}
                />
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
