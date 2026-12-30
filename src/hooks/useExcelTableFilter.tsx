import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Filter, ArrowUp, ArrowDown, Search, X, Check, ArrowUpDown } from 'lucide-react';
import { cn } from '../lib/utils';

export interface ExcelColumnConfig<T> {
  key: string;
  label: string;
  getValue: (item: T) => any;
  getFilterValue?: (item: T) => string;
  sortFn?: (a: T, b: T, direction: 'asc' | 'desc') => number;
}

export function useExcelTableFilter<T>(
  data: T[],
  configs: ExcelColumnConfig<T>[]
) {
  // Active filters mapping column keys to lists of selected string values.
  // If a column key is not present or has empty list, no filter is active on that column.
  const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>({});
  
  // Current sort config: column key and sort direction.
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);

  // Clear all filters and sorts
  const clearFilters = () => {
    setActiveFilters({});
    setSortConfig(null);
  };

  // Get unique filterable string values for a column key
  const getUniqueValues = (colKey: string) => {
    const config = configs.find(c => c.key === colKey);
    if (!config) return [];
    
    const values = data.map(item => {
      if (config.getFilterValue) {
        return config.getFilterValue(item);
      }
      const val = config.getValue(item);
      if (val === null || val === undefined || val === '') return '(Blanks)';
      return String(val);
    });
    
    // De-duplicate and sort alphabetically/numerically
    return Array.from(new Set(values)).sort((a, b) => 
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    );
  };

  // Filter and sort data array based on active filters and sorting
  const filteredData = useMemo(() => {
    let result = [...data];
    
    // 1. Filter
    for (const colKey in activeFilters) {
      if (Object.prototype.hasOwnProperty.call(activeFilters, colKey)) {
        const selectedValues = activeFilters[colKey];
        if (!selectedValues || selectedValues.length === 0) continue;
        const config = configs.find(c => c.key === colKey);
        if (!config) continue;
        
        result = result.filter(item => {
          const itemVal = config.getFilterValue 
            ? config.getFilterValue(item)
            : (() => {
                const val = config.getValue(item);
                if (val === null || val === undefined || val === '') return '(Blanks)';
                return String(val);
              })();
              
          return selectedValues.includes(itemVal);
        });
      }
    }
    
    // 2. Sort
    if (sortConfig) {
      const { key, direction } = sortConfig;
      const config = configs.find(c => c.key === key);
      if (config) {
        if (config.sortFn) {
          result.sort((a, b) => config.sortFn!(a, b, direction));
        } else {
          result.sort((a, b) => {
            const valA = config.getValue(a);
            const valB = config.getValue(b);
            
            if (valA === valB) return 0;
            if (valA === null || valA === undefined) return direction === 'asc' ? 1 : -1;
            if (valB === null || valB === undefined) return direction === 'asc' ? -1 : 1;
            
            // Numeric check
            const numA = Number(valA);
            const numB = Number(valB);
            if (!isNaN(numA) && !isNaN(numB)) {
              return direction === 'asc' ? numA - numB : numB - numA;
            }
            
            const cmp = typeof valA === 'string' && typeof valB === 'string'
              ? valA.localeCompare(valB, undefined, { numeric: true, sensitivity: 'base' })
              : (valA < valB ? -1 : 1);
              
            return direction === 'asc' ? cmp : -cmp;
          });
        }
      }
    }
    
    return result;
  }, [data, activeFilters, sortConfig, configs]);

  // Helper to generate props for the ExcelTableHeader component
  const getFilterProps = (key: string) => {
    return {
      uniqueValues: getUniqueValues(key),
      selectedValues: activeFilters[key],
      onFilterChange: (selected: string[] | null) => {
        setActiveFilters(prev => {
          const next = { ...prev };
          if (!selected || selected.length === 0) {
            delete next[key];
          } else {
            next[key] = selected;
          }
          return next;
        });
      },
      sortConfig,
      onSortChange: (direction: 'asc' | 'desc' | null) => {
        if (!direction) {
          setSortConfig(null);
        } else {
          setSortConfig({ key, direction });
        }
      }
    };
  };

  return {
    filteredData,
    activeFilters,
    setActiveFilters,
    sortConfig,
    setSortConfig,
    clearFilters,
    getFilterProps,
  };
}

interface ExcelTableHeaderProps {
  label: string;
  columnKey: string;
  uniqueValues: string[];
  selectedValues: string[] | undefined;
  onFilterChange: (selected: string[] | null) => void;
  sortConfig: { key: string; direction: 'asc' | 'desc' } | null;
  onSortChange: (direction: 'asc' | 'desc' | null) => void;
  alignRight?: boolean;
  className?: string;
}

export function ExcelTableHeader({
  label,
  columnKey,
  uniqueValues,
  selectedValues,
  onFilterChange,
  sortConfig,
  onSortChange,
  alignRight = false,
  className,
}: ExcelTableHeaderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  const isFilterActive = selectedValues !== undefined && selectedValues.length > 0;
  const isSortedAsc = sortConfig?.key === columnKey && sortConfig?.direction === 'asc';
  const isSortedDesc = sortConfig?.key === columnKey && sortConfig?.direction === 'desc';

  // Toggle dropdown visibility
  const toggleDropdown = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsOpen(!isOpen);
  };

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Reset search query when dropdown closes
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
    }
  }, [isOpen]);

  // Handle unique value selection toggling
  const handleCheckboxToggle = (val: string) => {
    const currentSelected = selectedValues ? [...selectedValues] : [...uniqueValues];
    const index = currentSelected.indexOf(val);
    
    if (index > -1) {
      currentSelected.splice(index, 1);
    } else {
      currentSelected.push(val);
    }
    
    // If all options are checked, it's equivalent to no filter active
    if (currentSelected.length === uniqueValues.length) {
      onFilterChange(null);
    } else {
      onFilterChange(currentSelected);
    }
  };

  // Select all or Deselect all options
  const handleSelectAllToggle = () => {
    const allChecked = !selectedValues || selectedValues.length === uniqueValues.length;
    if (allChecked) {
      // Uncheck all (active filter becomes empty list)
      onFilterChange([]);
    } else {
      // Check all (clear filter)
      onFilterChange(null);
    }
  };

  // Filtered unique values list based on search query
  const displayedValues = useMemo(() => {
    if (!searchQuery) return uniqueValues;
    return uniqueValues.filter(val => 
      val.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [uniqueValues, searchQuery]);

  const allChecked = !selectedValues || selectedValues.length === uniqueValues.length;
  const noneChecked = selectedValues !== undefined && selectedValues.length === 0;
  const isIndeterminate = !allChecked && !noneChecked;

  return (
    <th className={cn(
      "px-5 py-4 font-black text-slate-700 uppercase tracking-widest text-[9px] relative select-none group border-b border-slate-200",
      alignRight ? "text-right" : "text-left",
      className
    )}>
      <div className={cn("flex items-center gap-1.5", alignRight ? "justify-end" : "justify-start")}>
        <span>{label}</span>
        
        {/* Sort indicator inside header (non-active state is visible on hover) */}
        <div className="flex items-center gap-0.5 shrink-0">
          {isSortedAsc && <ArrowUp className="w-3 h-3 text-[#215893]" />}
          {isSortedDesc && <ArrowDown className="w-3 h-3 text-[#215893]" />}
          
          <button
            type="button"
            onClick={toggleDropdown}
            className={cn(
              "p-1 rounded-md transition-all cursor-pointer flex items-center justify-center",
              isFilterActive 
                ? "text-white bg-[#215893] hover:bg-[#1a4675] shadow-sm scale-105" 
                : "text-slate-400 hover:text-slate-700 hover:bg-slate-100 opacity-60 group-hover:opacity-100"
            )}
            title={`Filter/Sort ${label}`}
          >
            <Filter className={cn("w-3 h-3", isFilterActive && "fill-current")} />
          </button>
        </div>
      </div>

      {isOpen && (
        <div
          ref={dropdownRef}
          className={cn(
            "absolute z-[999] mt-2.5 bg-white border border-slate-200 rounded-xl shadow-xl p-4 font-sans normal-case text-xs font-semibold text-slate-700 w-64 text-left divide-y divide-slate-100 space-y-3",
            alignRight ? "right-2" : "left-2"
          )}
          onClick={(e) => e.stopPropagation()}
        >
          {/* 1. Sorting Section */}
          <div className="space-y-2 pb-1">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Sort</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onSortChange('asc');
                  setIsOpen(false);
                }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-center transition-all cursor-pointer",
                  isSortedAsc 
                    ? "bg-[#215893] text-white border-[#215893] shadow-md shadow-blue-900/10 font-bold" 
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>A-Z</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSortChange('desc');
                  setIsOpen(false);
                }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-center transition-all cursor-pointer",
                  isSortedDesc 
                    ? "bg-[#215893] text-white border-[#215893] shadow-md shadow-blue-900/10 font-bold" 
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Z-A</span>
              </button>
            </div>
          </div>

          {/* 2. Filter Search and Controls */}
          <div className="space-y-3 pt-3">
            <div className="flex justify-between items-center">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Filter values</p>
              {isFilterActive && (
                <button
                  type="button"
                  onClick={() => onFilterChange(null)}
                  className="text-[#215893] hover:underline text-[10px] font-bold uppercase tracking-wide cursor-pointer"
                >
                  Clear Filter
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search options..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] font-medium text-slate-800"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Checkbox List */}
            <div className="space-y-2 max-h-40 overflow-y-auto pr-1 py-0.5">
              {/* Select All Toggle */}
              {displayedValues.length > 0 && !searchQuery && (
                <label className="flex items-center gap-2 px-1 py-0.5 rounded hover:bg-slate-50 transition-colors cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={allChecked}
                    ref={(el) => {
                      if (el) {
                        el.indeterminate = isIndeterminate;
                      }
                    }}
                    onChange={handleSelectAllToggle}
                    className="w-3.5 h-3.5 text-[#215893] rounded border-slate-350 focus:ring-[#215893]/20"
                  />
                  <span className="font-extrabold text-slate-800">Select All</span>
                </label>
              )}

              {displayedValues.length === 0 ? (
                <p className="text-center text-slate-400 py-3 italic">No values match search.</p>
              ) : (
                displayedValues.map((val) => {
                  const isChecked = !selectedValues || selectedValues.includes(val);
                  return (
                    <label
                      key={val}
                      className="flex items-center gap-2 px-1 py-0.5 rounded hover:bg-slate-50 transition-colors cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleCheckboxToggle(val)}
                        className="w-3.5 h-3.5 text-[#215893] rounded border-slate-350 focus:ring-[#215893]/20"
                      />
                      <span className="truncate text-slate-700 font-medium">{val}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </th>
  );
}
