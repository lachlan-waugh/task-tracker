import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Check, Plus, Trash2, Calendar as CalendarIcon, X, Moon, Sun, Flame } from 'lucide-react';

// Utility for formatting dates consistently as YYYY-MM-DD for our data store
const toDateString = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function App() {
  const today = new Date();
  
  // State
  const [currentMonth, setCurrentMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(today);
  const [tasks, setTasks] = useState([]);
  const [completions, setCompletions] = useState({});
  const [newTaskName, setNewTaskName] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [showMobileTasks, setShowMobileTasks] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true); // Default to dark mode

  // Apply Dark Mode class to HTML tag
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Load data from backend on mount
  useEffect(() => {
    fetch('/api/data')
      .then(res => res.json())
      .then(data => {
        if (data.tasks && data.tasks.length > 0) {
          setTasks(data.tasks);
        } else {
          // Default initial tasks if none exist
          const defaultTasks = [
            { id: '1', name: 'Read 10 pages' },
            { id: '2', name: 'Exercise for 30 mins' },
            { id: '3', name: 'Drink 2L water' }
          ];
          setTasks(defaultTasks);
          // Save defaults to DB
          defaultTasks.forEach(t => fetch('/api/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(t)
          }).catch(console.error));
        }
        
        if (data.completions) {
          setCompletions(data.completions);
        }
        
        setIsLoaded(true);
      })
      .catch(err => {
        console.error('Failed to load data:', err);
        // Fallback for UI if backend is offline
        setTasks([
          { id: '1', name: 'Read 10 pages' },
          { id: '2', name: 'Exercise for 30 mins' },
          { id: '3', name: 'Drink 2L water' }
        ]);
        setIsLoaded(true);
      });
  }, []);

  // Calendar generation logic
  const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();
  
  const calendarDays = [];
  // Padding for previous month
  for (let i = 0; i < firstDayOfMonth; i++) {
    calendarDays.push(null);
  }
  // Actual days
  for (let i = 1; i <= daysInMonth; i++) {
    calendarDays.push(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), i));
  }

  // Handlers
  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const addTask = async (e) => {
    e.preventDefault();
    if (!newTaskName.trim()) return;
    
    const newTask = {
      id: Date.now().toString(),
      name: newTaskName.trim()
    };
    
    // Optimistic UI update
    setTasks([...tasks, newTask]);
    setNewTaskName('');

    // Persist to database
    try {
      await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTask)
      });
    } catch (err) {
      console.error("Error saving task:", err);
    }
  };

  const deleteTask = async (taskId) => {
    // Optimistic UI update
    setTasks(tasks.filter(t => t.id !== taskId));
    
    const newCompletions = { ...completions };
    Object.keys(newCompletions).forEach(date => {
      newCompletions[date] = newCompletions[date].filter(id => id !== taskId);
    });
    setCompletions(newCompletions);

    // Persist deletion to database
    try {
      await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
    } catch (err) {
      console.error("Error deleting task:", err);
    }
  };

  const toggleTaskCompletion = async (taskId) => {
    const dateStr = toDateString(selectedDate);
    
    // Determine the current state BEFORE entering the async state updater
    const dayCompletions = completions[dateStr] || [];
    const wasCompleted = dayCompletions.includes(taskId);
    
    // Optimistic UI update
    setCompletions(prev => {
      let newDayCompletions;
      if (wasCompleted) {
        newDayCompletions = dayCompletions.filter(id => id !== taskId);
      } else {
        newDayCompletions = [...dayCompletions, taskId];
      }
      
      return {
        ...prev,
        [dateStr]: newDayCompletions
      };
    });

    // Persist to database using the pre-calculated value
    try {
      await fetch('/api/completions/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: dateStr, taskId, isCompleted: wasCompleted })
      });
    } catch (err) {
      console.error("Error toggling completion:", err);
    }
  };

  // Status helpers
  const getDayStatus = (dateStr) => {
    if (tasks.length === 0) return 'none';
    const dayComps = completions[dateStr] || [];
    
    // Filter out any completion records for tasks that have been deleted
    const validComps = dayComps.filter(compId => tasks.some(t => t.id === compId));
    
    if (validComps.length === 0) return 'none';
    if (validComps.length === tasks.length) return 'complete';
    return 'partial';
  };

  const getDayColorClasses = (status, isSelected, isToday) => {
    let baseClasses = "relative w-full h-12 sm:h-16 flex items-start justify-start p-1 sm:p-2 border transition-all duration-200 cursor-pointer rounded-lg ";
    
    // Status colors
    if (status === 'complete') {
      baseClasses += "bg-emerald-400 dark:bg-emerald-600 border-emerald-500 dark:border-emerald-600 text-emerald-950 dark:text-emerald-50 font-medium hover:bg-emerald-500 dark:hover:bg-emerald-500 ";
    } else if (status === 'partial') {
      baseClasses += "bg-amber-200 dark:bg-amber-600/80 border-amber-300 dark:border-amber-600/80 text-amber-950 dark:text-amber-50 font-medium hover:bg-amber-300 dark:hover:bg-amber-500 ";
    } else {
      baseClasses += "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 ";
    }

    // Selected state ring
    if (isSelected) {
      baseClasses += "ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-slate-900 z-10 ";
    }

    // Today indicator
    if (isToday && !isSelected) {
      baseClasses += "ring-1 ring-slate-400 dark:ring-slate-500 ";
    }

    return baseClasses;
  };

  // Streak calculation
  const currentStreak = (() => {
    if (tasks.length === 0) return 0;
    let streak = 0;
    let dateToCheck = new Date(today);

    // Helper to check if a specific date is 100% complete (ignoring deleted tasks)
    const isDayComplete = (date) => {
      const dateStr = toDateString(date);
      const dayComps = completions[dateStr] || [];
      const validComps = dayComps.filter(compId => tasks.some(t => t.id === compId));
      return validComps.length === tasks.length && tasks.length > 0;
    };

    // Check today
    let isTodayComplete = isDayComplete(dateToCheck);
    if (isTodayComplete) streak++;

    // Check yesterday and beyond
    dateToCheck.setDate(dateToCheck.getDate() - 1);
    
    // If today is NOT complete, we still check yesterday. If yesterday is complete, 
    // the streak continues from yesterday. If yesterday is NOT complete, the streak is 0.
    let isYesterdayComplete = isDayComplete(dateToCheck);
    
    if (!isTodayComplete && !isYesterdayComplete) {
      return 0;
    }

    // Loop backwards continuously counting completed days
    while (true) {
      if (isDayComplete(dateToCheck)) {
        streak++;
        dateToCheck.setDate(dateToCheck.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  })();

  if (!isLoaded) return null; // Prevent hydration flash

  const selectedDateStr = toDateString(selectedDate);
  const selectedDayCompletions = completions[selectedDateStr] || [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col md:flex-row font-sans text-slate-900 dark:text-slate-100 transition-colors duration-200">
      
      {/* LEFT CONTENT: CALENDAR */}
      <div className="flex-1 p-4 md:p-8 max-w-5xl mx-auto w-full flex flex-col">
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex-1 flex flex-col transition-colors duration-200">
          
          {/* Calendar Header */}
          <div className="flex items-center justify-between p-4 sm:p-6 border-b border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800 transition-colors duration-200">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 sm:w-6 sm:h-6 text-blue-500 dark:text-blue-400" />
              {currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
            </h1>
            <div className="flex items-center gap-1 sm:gap-2">
              <button 
                onClick={() => setIsDarkMode(!isDarkMode)}
                className="p-1.5 sm:p-2 mr-1 sm:mr-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                title="Toggle Dark Mode"
              >
                {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
              <button 
                onClick={handlePrevMonth}
                className="p-1.5 sm:p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button 
                onClick={() => {
                  setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                  setSelectedDate(today);
                  setShowMobileTasks(true);
                }}
                className="px-2 sm:px-3 py-1 text-xs sm:text-sm font-medium rounded-md text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors"
              >
                Today
              </button>
              <button 
                onClick={handleNextMonth}
                className="p-1.5 sm:p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="p-4 sm:p-6">
            <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} className="text-center text-[10px] sm:text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider py-2">
                  {day}
                </div>
              ))}
            </div>
            
            <div className="grid grid-cols-7 gap-1 sm:gap-3">
              {calendarDays.map((date, index) => {
                if (!date) {
                  return <div key={`empty-${index}`} className="w-full h-12 sm:h-16" />;
                }

                const dateStr = toDateString(date);
                const isToday = toDateString(today) === dateStr;
                const isSelected = selectedDateStr === dateStr;
                const status = getDayStatus(dateStr);

                return (
                  <button
                    key={dateStr}
                    onClick={() => {
                      setSelectedDate(date);
                      setShowMobileTasks(true);
                    }}
                    className={getDayColorClasses(status, isSelected, isToday)}
                  >
                    <span className="text-sm sm:text-base">{date.getDate()}</span>
                    
                    {/* Tiny dots for mobile to show partial completion easily if colors are hard to see */}
                    {status === 'partial' && (
                      <div className="absolute bottom-1 sm:bottom-2 right-1 sm:right-2 w-1.5 h-1.5 rounded-full bg-amber-600 dark:bg-amber-300" />
                    )}
                    {status === 'complete' && (
                      <div className="absolute bottom-1 sm:bottom-2 right-1 sm:right-2 w-1.5 h-1.5 rounded-full bg-emerald-700 dark:bg-emerald-300" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          
          {/* Legend */}
          <div className="mt-auto border-t border-slate-100 dark:border-slate-700 p-3 sm:p-4 bg-slate-50 dark:bg-slate-800/50 flex flex-wrap gap-3 sm:gap-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 justify-center transition-colors duration-200">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 sm:w-4 sm:h-4 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600"></div>
              <span>No Tasks Done</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 sm:w-4 sm:h-4 rounded bg-amber-200 dark:bg-amber-600/80 border border-amber-300 dark:border-amber-500"></div>
              <span>Partial</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 sm:w-4 sm:h-4 rounded bg-emerald-400 dark:bg-emerald-600 border border-emerald-500 dark:border-emerald-500"></div>
              <span>Complete</span>
            </div>
          </div>
          
        </div>
      </div>

      {/* RIGHT SIDEBAR: TASKS (Modal on Mobile) */}
      <div className={`w-full bg-white dark:bg-slate-800 flex-col shadow-[-4px_0_15px_-3px_rgba(0,0,0,0.05)] ${
        showMobileTasks ? 'fixed inset-0 z-50 flex' : 'hidden'
      } md:relative md:flex md:w-96 md:min-h-screen md:border-l md:border-slate-200 dark:md:border-slate-700 md:z-auto transition-colors duration-200`}>
        
        {/* Sidebar Header */}
        <div className="p-6 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 flex justify-between items-start transition-colors duration-200">
          <div>
            <h2 className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              Tasks For
            </h2>
            <div className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              {selectedDate.toLocaleDateString('default', { weekday: 'short', month: 'short', day: 'numeric' })}
              {toDateString(selectedDate) === toDateString(today) && (
                <span className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-[10px] sm:text-xs py-1 px-2 rounded-full font-medium ml-2 uppercase">
                  Today
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {currentStreak > 0 && (
              <div 
                className="flex items-center gap-1.5 bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400 px-3 py-1 rounded-full text-xs sm:text-sm font-bold border border-orange-200 dark:border-orange-800/50"
                title={`${currentStreak} day streak!`}
              >
                <Flame className="w-4 h-4" />
                <span>{currentStreak}</span>
              </div>
            )}
            <button 
              onClick={() => setShowMobileTasks(false)}
              className="md:hidden p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 bg-slate-200/50 dark:bg-slate-700/50 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Task List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {tasks.length === 0 ? (
            <div className="text-center py-10">
              <div className="w-16 h-16 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center mx-auto mb-4 transition-colors duration-200">
                <Check className="w-8 h-8 text-slate-300 dark:text-slate-500" />
              </div>
              <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">You haven't set up any daily tasks yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.map(task => {
                const isCompleted = selectedDayCompletions.includes(task.id);
                return (
                  <button
                    key={task.id}
                    onClick={() => toggleTaskCompletion(task.id)}
                    className={`w-full text-left group flex items-center gap-3 p-3 sm:p-4 rounded-xl border transition-all duration-200 ${
                      isCompleted 
                        ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/50' 
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-600 hover:border-blue-300 dark:hover:border-blue-500 hover:shadow-sm'
                    }`}
                  >
                    <div className={`flex-shrink-0 w-5 h-5 sm:w-6 sm:h-6 rounded-full border flex items-center justify-center transition-colors ${
                      isCompleted
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : 'border-slate-300 dark:border-slate-500 text-transparent group-hover:border-blue-400 dark:group-hover:border-blue-400'
                    }`}>
                      <Check className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={3} />
                    </div>
                    <span className={`flex-1 text-sm sm:text-base ${isCompleted ? 'text-emerald-800 dark:text-emerald-300 line-through opacity-70' : 'text-slate-700 dark:text-slate-200 font-medium'}`}>
                      {task.name}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Manage Tasks Section */}
        <div className="p-4 sm:p-6 border-t border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 transition-colors duration-200">
          <h3 className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 mb-3 sm:mb-4">Manage Daily Tasks</h3>
          
          <form onSubmit={addTask} className="flex gap-2 mb-4">
            <input
              type="text"
              value={newTaskName}
              onChange={(e) => setNewTaskName(e.target.value)}
              placeholder="E.g., Read 20 pages..."
              className="flex-1 px-3 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm placeholder-slate-400 dark:placeholder-slate-500 transition-colors"
            />
            <button
              type="submit"
              disabled={!newTaskName.trim()}
              className="bg-blue-600 text-white p-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </form>

          <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
            {tasks.map(task => (
              <div key={`manage-${task.id}`} className="flex items-center justify-between group py-1.5 px-2 hover:bg-white dark:hover:bg-slate-700 rounded-md transition-colors">
                <span className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 truncate mr-2">{task.name}</span>
                <button
                  onClick={() => deleteTask(task.id)}
                  className="text-slate-400 hover:text-red-500 dark:hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all p-1"
                  title="Delete task"
                >
                  <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}

