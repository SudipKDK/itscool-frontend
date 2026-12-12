"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Award, Download } from "lucide-react";
import { studentsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";

export function ReportCardsPanel({ studentId }: { studentId: string }) {
  const { schoolId } = useAuth();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["student-results", schoolId, studentId],
    queryFn: () => studentsApi.results(studentId),
  });

  const handlePdf = async (examId: string) => {
    setDownloadingId(examId);
    try {
      await studentsApi.downloadReportCard(studentId, examId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not download report card");
    } finally {
      setDownloadingId(null);
    }
  };

  if (isLoading) return <div className="h-44 rounded-lg border border-border bg-surface animate-pulse" />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data?.length) {
    return (
      <EmptyState
        icon={<Award className="h-5 w-5" />}
        title="No exam results yet"
        description="Published exam report cards will appear here once marks are finalized."
      />
    );
  }

  return (
    <div className="space-y-4">
      {data.map((card) => (
        <Card key={card.exam.id}>
          <CardHeader>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle>{card.exam.name}</CardTitle>
                <Badge variant={card.exam.publishedAt ? "success" : "warning"}>
                  {card.exam.publishedAt ? "Published" : "Draft"}
                </Badge>
                {card.passed !== null && (
                  <Badge variant={card.passed ? "success" : "danger"}>
                    {card.passed ? "Pass" : "Fail"}
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {card.exam.academicYear.name}
                {card.exam.term ? ` · ${card.exam.term.name}` : ""}
                {card.rank !== null && card.outOf ? ` · Rank ${card.rank} of ${card.outOf}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {card.percent !== null && (
                <div className="text-right">
                  <div className="text-lg font-medium tabular-nums text-foreground">
                    {card.percent}% {card.band ? `(${card.band})` : ""}
                  </div>
                  <div className="text-2xs text-muted-foreground tabular-nums">
                    {card.total} / {card.max}
                  </div>
                </div>
              )}
              <Button
                size="xs"
                variant="outline"
                loading={downloadingId === card.exam.id}
                onClick={() => void handlePdf(card.exam.id)}
              >
                <Download className="h-3.5 w-3.5" />
                PDF
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead className="text-right">Marks</TableHead>
                  <TableHead className="text-right">Pass / max</TableHead>
                  <TableHead className="text-right">%</TableHead>
                  <TableHead>Grade</TableHead>
                  <TableHead>Remark</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {card.subjects.map((sub) => (
                  <TableRow key={sub.name}>
                    <TableCell className="font-medium">{sub.name}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {!sub.entered ? (
                        <span className="text-muted-foreground">—</span>
                      ) : sub.marks === null ? (
                        <Badge variant="danger">Absent</Badge>
                      ) : (
                        <span className={sub.passed === false ? "text-danger font-medium" : ""}>{sub.marks}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-secondary">
                      {sub.passMarks} / {sub.maxMarks}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{sub.percent !== null ? `${sub.percent}%` : "—"}</TableCell>
                    <TableCell>{sub.band ? <Badge variant="neutral">{sub.band}</Badge> : "—"}</TableCell>
                    <TableCell className="text-secondary">{sub.remark ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {(card.conduct || card.classTeacherRemark) && (
              <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
                {card.conduct && (
                  <div className="flex gap-2">
                    <dt className="text-muted-foreground">Conduct</dt>
                    <dd className="font-medium text-foreground">{card.conduct}</dd>
                  </div>
                )}
                {card.classTeacherRemark && (
                  <div>
                    <dt className="text-xs text-muted-foreground">Class teacher&apos;s remark</dt>
                    <dd className="mt-0.5 whitespace-pre-wrap text-foreground">{card.classTeacherRemark}</dd>
                  </div>
                )}
              </dl>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
