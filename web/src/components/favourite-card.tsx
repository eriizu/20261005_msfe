import { useMemo } from "react"
import { CalendarClockIcon, RadioIcon, StarIcon } from "lucide-react"

import { api, StopNotServedError, type StopTimeDto } from "@/api"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { DUE_SECONDS, FLASH_SECONDS, isRealtime, upcomingDepartures, type Departure } from "@/lib/departures"
import { secondsUntil } from "@/lib/time"
import { cn } from "@/lib/utils"

const SHOWN = 2

/** Times of one stop, or why they could not be loaded. */
export type StopResult = { data: StopTimeDto[] } | { error: Error }

/**
 * Times of several stops in one go. A stop that is not served today fails on
 * its own; any other failure (backend unreachable…) fails the whole batch, so
 * the page shows as disconnected and keeps the last data.
 */
export async function fetchStopsTimes(stops: string[]): Promise<Record<string, StopResult>> {
  const settled = await Promise.allSettled(stops.map((s) => api.stopTimes(s)))
  const out: Record<string, StopResult> = {}
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") out[stops[i]] = { data: r.value }
    else if (r.reason instanceof StopNotServedError) out[stops[i]] = { error: r.reason }
    else throw r.reason
  })
  return out
}

interface FavouriteCardProps {
  stop: string
  /** Undefined while loading. */
  result: StopResult | undefined
  now: number
  onOpen: (stop: string) => void
  onRemove: (stop: string) => void
}

/** A favourite stop with its next two buses. */
export function FavouriteCard({ stop, result, now, onOpen, onRemove }: FavouriteCardProps) {
  const data = result && "data" in result ? result.data : undefined
  const next = useMemo(
    () =>
      data
        ? upcomingDepartures(data, now)
            .filter((d) => !d.passed)
            .slice(0, SHOWN)
        : [],
    [data, now],
  )

  return (
    <Card className="relative gap-3 px-4 py-4 transition-colors has-[button[data-open]:hover]:bg-muted/50">
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          data-open
          onClick={() => onOpen(stop)}
          className="min-w-0 text-left outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
        >
          <h2 className="truncate font-heading text-base font-semibold">{stop}</h2>
          <p className="truncate text-sm text-muted-foreground">
            {next[0] ? `to ${next[0].dto.destination ?? "Unknown"}` : " "}
          </p>
        </button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="relative -mt-1 -mr-2"
          onClick={() => onRemove(stop)}
          aria-label={`Remove ${stop} from favourites`}
        >
          <StarIcon className="fill-amber-400 text-amber-500" />
        </Button>
      </div>

      {result && "error" in result ? (
        <p className="text-sm text-muted-foreground">Not served today</p>
      ) : !data ? (
        <div className="grid grid-cols-2 gap-2" aria-busy>
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="h-14 rounded-lg" />
        </div>
      ) : next.length === 0 ? (
        <p className="text-sm text-muted-foreground">No more departures today</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2">
          {next.map((d) => (
            <li key={d.key}>
              <Wait departure={d} now={now} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function Wait({ departure, now }: { departure: Departure; now: number }) {
  const realtime = isRealtime(departure)
  const seconds = secondsUntil(departure.effective, now)
  const minutes = Math.floor(seconds / 60)
  // Flips every second, in step with `now`, like on the stop page.
  const dimmed = seconds < FLASH_SECONDS && Math.floor(now / 1000) % 2 === 1
  return (
    <div className="flex flex-col gap-0.5 rounded-lg bg-muted/60 px-3 py-2">
      <span className="text-2xl leading-none font-medium tabular-nums">
        {seconds < DUE_SECONDS ? (
          <span className={cn(dimmed && "text-foreground/20 motion-reduce:text-inherit")}>due</span>
        ) : (
          <>
            {minutes}
            <span className="ml-0.5 text-sm font-normal text-muted-foreground">min</span>
          </>
        )}
      </span>
      <span
        className={cn(
          "inline-flex items-center gap-1 text-xs",
          realtime ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground",
        )}
      >
        {realtime ? (
          <RadioIcon className="size-3 animate-pulse" />
        ) : (
          <CalendarClockIcon className="size-3" />
        )}
        {realtime ? "realtime" : departure.unreliable ? "unreliable" : "scheduled"}
      </span>
    </div>
  )
}
