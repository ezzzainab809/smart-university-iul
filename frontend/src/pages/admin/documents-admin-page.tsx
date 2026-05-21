import { useState, useRef } from 'react'
import {
  useIngestFile, useDocuments, useDeleteDocument,
  useDepartments, useFaculties,
} from '@/hooks/queries/use-admin-queries'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Upload, FileText, CheckCircle, AlertCircle, X } from 'lucide-react'
import { KNOWLEDGE_BASE_FILES } from '@/data/mock-data'
import type { AnnouncementRole } from '@/types'
import { cn } from '@/lib/utils'

const ROLE_OPTIONS: { value: AnnouncementRole; label: string }[] = [
  { value: 'student', label: 'Students' },
  { value: 'professor', label: 'Professors' },
  { value: 'department_head', label: 'Department Heads' },
  { value: 'dean', label: 'Deans' },
]

const YEAR_OPTIONS = [1, 2, 3, 4, 5, 6, 7]


interface UploadResult {
  name: string
  chunks: number
  status: 'success' | 'error'
}

export default function DocumentsAdminPage() {
  const ingestMut = useIngestFile()
  const { data: ingestedDocs = [] } = useDocuments()
  const deleteMut = useDeleteDocument()
  const ingestedNames = new Set(ingestedDocs.map((d) => d.source))
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)
  const [results, setResults] = useState<UploadResult[]>([])
  const [uploading, setUploading] = useState(false)
    const { data: departments = [] } = useDepartments()
  const { data: faculties = [] } = useFaculties()

  // Targeting applied to every file in the batch. Empty / null = world-readable.
  const [targetRoles, setTargetRoles] = useState<AnnouncementRole[]>([])
  const [facultyId, setFacultyId] = useState<number | null>(null)
  const [departmentId, setDepartmentId] = useState<number | null>(null)
  const [targetYear, setTargetYear] = useState<number | null>(null)

  const toggleRole = (role: AnnouncementRole) => {
    setTargetRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    )
  }

  const availableDepartments = facultyId == null
    ? departments
    : departments.filter((d) => d.faculty_id === facultyId)


    const handleFiles = async (files: FileList | File[]) => {
    setUploading(true)
    for (const file of Array.from(files)) {
      try {
        const res = await ingestMut.mutateAsync({
          file,
          target_roles: targetRoles,
          faculty_id: facultyId,
          department_id: departmentId,
          target_year: targetYear,
        })
        setResults((prev) => [...prev, { name: file.name, chunks: res.chunks_created, status: 'success' }])
      } catch {
        setResults((prev) => [...prev, { name: file.name, chunks: 0, status: 'error' }])
      }
    }
    setUploading(false)
  }


  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(false)
    if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files)
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-6 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Documents</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Upload files to the RAG knowledge base</p>
        </div>

        {/* Upload zone */}
        <Card className="mb-6">
          <CardContent className="p-6">
            {/* Audience controls — applied to every file in this upload batch */}
            <div className="mb-5 rounded-lg border bg-muted/30 p-4 space-y-3">
              <div>
                <p className="text-sm font-semibold">Audience</p>
                <p className="text-xs text-muted-foreground">
                  Leave all fields empty to make these documents readable by everyone.
                </p>
              </div>

              <div>
                <label className="text-sm font-medium">Visible to roles</label>
                <div className="flex flex-wrap gap-3 mt-1">
                  {ROLE_OPTIONS.map((opt) => (
                    <label key={opt.value} className="inline-flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={targetRoles.includes(opt.value)}
                        onChange={() => toggleRole(opt.value)}
                        className="size-4"
                      />
                      {opt.label}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-1">None ticked = all roles.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">Faculty</label>
                  <select
                    value={facultyId ?? ''}
                    onChange={(e) => {
                      const v = e.target.value ? Number(e.target.value) : null
                      setFacultyId(v)
                      // Clear department if it no longer matches the chosen faculty.
                      if (v != null && departmentId != null) {
                        const dept = departments.find((d) => d.id === departmentId)
                        if (!dept || dept.faculty_id !== v) setDepartmentId(null)
                      }
                    }}
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    <option value="">All faculties</option>
                    {faculties.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Department</label>
                  <select
                    value={departmentId ?? ''}
                    onChange={(e) => setDepartmentId(e.target.value ? Number(e.target.value) : null)}
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    <option value="">All departments</option>
                    {availableDepartments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Year of study (students only)</label>
                <select
                  value={targetYear ?? ''}
                  onChange={(e) => setTargetYear(e.target.value ? Number(e.target.value) : null)}
                  className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                >
                  <option value="">Any year</option>
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>Year {y}</option>
                  ))}
                </select>
              </div>

            </div>

            <div
              className={cn(
                'border-2 border-dashed rounded-xl p-8 text-center transition-colors',
                dragActive ? 'border-primary bg-primary/5' : 'border-border',
              )}
              onDragOver={(e) => { e.preventDefault(); setDragActive(true) }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
            >
              <Upload className="size-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-sm text-foreground font-medium mb-1">
                Drag & drop files here, or click to browse
              </p>
              <p className="text-xs text-muted-foreground mb-4">
                Supports PDF, DOCX, TXT, CSV files
              </p>
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? 'Uploading...' : 'Choose Files'}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.txt,.csv"
                className="hidden"
                onChange={(e) => { if (e.target.files?.length) void handleFiles(e.target.files) }}
              />
            </div>
          </CardContent>
        </Card>

        {/* Upload results */}
        {results.length > 0 && (
          <Card className="mb-6">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Upload Results</CardTitle>
                <Button variant="ghost" size="icon-xs" onClick={() => setResults([])}><X className="size-3.5" /></Button>
              </div>
            </CardHeader>
            <CardContent className="pt-0 space-y-2">
              {results.map((r, i) => (
                <Alert key={i} variant={r.status === 'error' ? 'destructive' : 'default'}>
                  {r.status === 'success' ? <CheckCircle className="size-4" /> : <AlertCircle className="size-4" />}
                  <AlertDescription>
                    <span className="font-medium">{r.name}</span>
                    {r.status === 'success'
                      ? ` — ${r.chunks} chunks created`
                      : ' — Upload failed'}
                  </AlertDescription>
                </Alert>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Knowledge base files */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Expected Knowledge Base Files</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2">
              {KNOWLEDGE_BASE_FILES.map((f) => {
                const uploaded = ingestedNames.has(f)
                const doc = ingestedDocs.find((d) => d.source === f)
                return (
                  <div key={f} className="flex items-center gap-3 text-sm">
                    <FileText className="size-4 text-muted-foreground flex-shrink-0" />
                    <span className="flex-1 text-foreground">{f}</span>
                    {uploaded && doc && (
                      <span className="text-xs text-muted-foreground">{doc.chunks} chunks</span>
                    )}
                    <Badge variant={uploaded ? 'default' : 'outline'} className="text-xs">
                      {uploaded ? 'Uploaded' : 'Pending'}
                    </Badge>
                    {uploaded && (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => deleteMut.mutate(f)}
                        title="Delete from knowledge base"
                        disabled={deleteMut.isPending}
                      >
                        <X className="size-3.5" />
                      </Button>
                    )}
                  </div>
                )
              })}

              {/* Extra uploads not in the expected list */}
              {ingestedDocs
                .filter((d) => !KNOWLEDGE_BASE_FILES.includes(d.source))
                .map((d) => (
                  <div key={d.source} className="flex items-center gap-3 text-sm">
                    <FileText className="size-4 text-muted-foreground flex-shrink-0" />
                    <span className="flex-1 text-foreground">{d.source}</span>
                    <span className="text-xs text-muted-foreground">{d.chunks} chunks</span>
                    <Badge variant="default" className="text-xs">Uploaded</Badge>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => deleteMut.mutate(d.source)}
                      title="Delete from knowledge base"
                      disabled={deleteMut.isPending}
                    >
                      <X className="size-3.5" />
                    </Button>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
