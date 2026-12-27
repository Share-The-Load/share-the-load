import { format, isValid, parseISO } from "date-fns"

export const formatDate = (date: string, dateFormat = "MMM dd, yyyy") => {
  const parsed = parseISO(date || "")
  return isValid(parsed) ? format(parsed, dateFormat) : "Time unavailable"
}
