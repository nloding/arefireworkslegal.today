import { useState } from "react";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getMunicipalitiesForState } from "@/lib/municipalities.functions";
import type { Municipality } from "@/data/municipalities";

export function MunicipalityCombobox({
  state,
  stateName,
  value,
  onChange,
}: {
  state: string;
  stateName: string;
  value: Municipality | null;
  onChange: (m: Municipality) => void;
}) {
  const [open, setOpen] = useState(false);
  const fetchMunicipalities = useServerFn(getMunicipalitiesForState);

  const { data: options, isLoading, isError } = useQuery({
    queryKey: ["municipalities", state],
    queryFn: () => fetchMunicipalities({ data: { state } }),
    enabled: Boolean(state),
    staleTime: 5 * 60_000,
  });

  if (isLoading) {
    return (
      <Button
        variant="outline"
        disabled
        className="h-14 w-full justify-start text-base bg-card border-border/70 rounded-2xl shadow-sm font-normal text-muted-foreground"
      >
        <Loader2 className="mr-3 h-4 w-4 animate-spin" />
        Grabbing municipalities for {stateName}…
      </Button>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="h-14 w-full justify-between text-base bg-card border-border/70 rounded-2xl shadow-sm font-normal"
        >
          <span className={cn(!value && "text-muted-foreground")}>
            {value ? value.name : "Start typing your city or town…"}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 rounded-2xl" align="start">
        <Command>
          <CommandInput placeholder="Search municipalities…" className="h-12" />
          <CommandList>
            <CommandEmpty>
              {isError
                ? "Couldn't load municipalities. Try again in a moment."
                : "No match — we'll still let you request it below."}
            </CommandEmpty>
            <CommandGroup>
              {(options ?? []).map((m) => (
                <CommandItem
                  key={m.id}
                  value={m.name}
                  onSelect={() => {
                    onChange(m);
                    setOpen(false);
                  }}
                  className="text-base"
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value?.id === m.id ? "opacity-100" : "opacity-0",
                    )}
                  />
                  {m.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
