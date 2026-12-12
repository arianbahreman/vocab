"use client"

import { Card, CardContent } from "@/components/ui/card"
import { CheckCircle2 } from "lucide-react"

interface Props {
  acceptedAnswer: string
  otherAcceptedAnswers: string[]
}

export function AcceptedAnswers({ acceptedAnswer, otherAcceptedAnswers }: Props) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="size-5 text-green-600" />
        <h4 className="text-sm font-medium">Accepted answer</h4>
      </div>
      <Card className="border-green-200 bg-green-50">
        <CardContent className="py-3">
          <p className="text-base">{acceptedAnswer}</p>
        </CardContent>
      </Card>
      {otherAcceptedAnswers.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">
            Other accepted answers
          </p>
          {otherAcceptedAnswers.map((a, i) => (
            <Card key={i} className="border-dashed">
              <CardContent className="py-2">
                <p className="text-sm text-muted-foreground">{a}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
