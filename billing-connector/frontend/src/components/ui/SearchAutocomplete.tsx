import * as React from "react"
import { useState, useRef, useEffect } from "react"
import { cn } from "../../lib/utils"
import { Input } from "./Input"
import { Search } from "lucide-react"

export interface SearchAutocompleteProps<T> {
  placeholder?: string;
  options: T[];
  filterOption: (option: T, query: string) => boolean;
  renderOption: (option: T) => React.ReactNode;
  onSelect: (option: T) => void;
  onSearchChange?: (query: string) => void;
  className?: string;
}

export function SearchAutocomplete<T>({ 
  placeholder = "Search...", 
  options, 
  filterOption,
  renderOption,
  onSelect,
  onSearchChange,
  className
}: SearchAutocompleteProps<T>) {
  const [query, setQuery] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const filteredOptions = query ? options.filter(opt => filterOption(opt, query)) : options;

  return (
    <div ref={wrapperRef} className={cn("relative", className)}>
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-cocoa/50" />
        <Input 
          className="pl-12"
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setIsOpen(true)
            onSearchChange?.(e.target.value)
          }}
          onFocus={() => setIsOpen(true)}
        />
      </div>
      
      {isOpen && (
        <div className="absolute z-10 mt-2 max-h-60 w-full overflow-auto rounded-2xl border border-sand bg-white py-2 shadow-cute">
          {filteredOptions.length === 0 ? (
            <div className="px-4 py-3 text-sm text-cocoa/50">No results found.</div>
          ) : (
            filteredOptions.map((option, index) => (
              <div
                key={index}
                className="cursor-pointer px-4 py-3 text-sm hover:bg-cream/50 transition-colors"
                onClick={() => {
                  onSelect(option)
                  setQuery("")
                  setIsOpen(false)
                }}
              >
                {renderOption(option)}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
