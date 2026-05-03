import { AlertCircle } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

interface ErrorStateProps {
  title?: string
  description?: string
  icon?: React.ReactNode
}

export function ErrorState({
  title = 'Error',
  description = 'Something went wrong. Please try again.',
  icon = <AlertCircle className="h-4 w-4" />,
}: ErrorStateProps) {
  return (
    <Alert variant="destructive">
      <div className="flex items-center gap-3">
        {icon}
        <div>
          <AlertTitle>{title}</AlertTitle>
          <AlertDescription>{description}</AlertDescription>
        </div>
      </div>
    </Alert>
  )
}

export function EmptyState({
  title = 'No Data',
  description = 'Nothing to display here yet.',
}: {
  title?: string
  description?: string
}) {
  return (
    <div className="flex items-center justify-center h-full py-12">
      <div className="text-center space-y-2">
        <h3 className="font-semibold text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  )
}
