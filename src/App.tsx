import React, { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp, 
  orderBy,
  setDoc,
  getDoc
} from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Circle, 
  LogOut, 
  LogIn, 
  Loader2, 
  Calendar,
  User as UserIcon,
  Search,
  Filter
} from 'lucide-react';
import { format } from 'date-fns';
import { auth, db, signInWithGoogle, logout, OperationType, handleFirestoreError } from './lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';
import { Separator } from '@/components/ui/separator';

interface Todo {
  id: string;
  text: string;
  completed: boolean;
  userId: string;
  createdAt: any;
  updatedAt: any;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTodo, setNewTodo] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAuthReady, setIsAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setIsAuthReady(true);
      setLoading(false);

      if (currentUser) {
        // Sync user profile to Firestore
        const userRef = doc(db, 'users', currentUser.uid);
        try {
          const userSnap = await getDoc(userRef);
          if (!userSnap.exists()) {
            await setDoc(userRef, {
              uid: currentUser.uid,
              email: currentUser.email,
              displayName: currentUser.displayName,
              photoURL: currentUser.photoURL,
              createdAt: serverTimestamp(),
              role: 'user'
            });
          }
        } catch (error) {
          console.error("Error syncing user profile:", error);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !isAuthReady) {
      setTodos([]);
      return;
    }

    const q = query(
      collection(db, 'todos'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const todosData: Todo[] = [];
      snapshot.forEach((doc) => {
        todosData.push({ id: doc.id, ...doc.data() } as Todo);
      });
      setTodos(todosData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'todos');
      toast.error("Failed to load todos. Please check permissions.");
    });

    return () => unsubscribe();
  }, [user, isAuthReady]);

  const handleAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodo.trim() || !user) return;

    try {
      await addDoc(collection(db, 'todos'), {
        text: newTodo.trim(),
        completed: false,
        userId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setNewTodo('');
      toast.success("Task added!");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'todos');
      toast.error("Failed to add task.");
    }
  };

  const toggleTodo = async (todo: Todo) => {
    try {
      await updateDoc(doc(db, 'todos', todo.id), {
        completed: !todo.completed,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `todos/${todo.id}`);
      toast.error("Failed to update task.");
    }
  };

  const deleteTodo = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'todos', id));
      toast.success("Task deleted.");
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `todos/${id}`);
      toast.error("Failed to delete task.");
    }
  };

  const filteredTodos = todos.filter(todo => {
    const matchesFilter = 
      filter === 'all' ? true :
      filter === 'active' ? !todo.completed :
      todo.completed;
    
    const matchesSearch = todo.text.toLowerCase().includes(searchQuery.toLowerCase());
    
    return matchesFilter && matchesSearch;
  });

  const completedCount = todos.filter(t => t.completed).length;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-neutral-50">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
        <p className="mt-4 text-neutral-500 font-medium">Loading your flow...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-neutral-50 p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center space-y-8"
        >
          <div className="space-y-2">
            <h1 className="text-4xl font-bold tracking-tight text-neutral-900">FocusFlow</h1>
            <p className="text-neutral-500">Simplify your day, one task at a time.</p>
          </div>
          
          <Card className="border-none shadow-xl bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Welcome Back</CardTitle>
              <CardDescription>Sign in to sync your tasks across all devices.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={signInWithGoogle} 
                className="w-full h-12 text-lg font-medium transition-all hover:scale-[1.02]"
              >
                <LogIn className="mr-2 h-5 w-5" />
                Continue with Google
              </Button>
            </CardContent>
          </Card>
          
          <p className="text-xs text-neutral-400">
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 font-sans pb-20">
      <Toaster position="top-center" />
      
      {/* Header */}
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-bottom border-neutral-200">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white font-bold">
              F
            </div>
            <h1 className="text-xl font-bold tracking-tight">FocusFlow</h1>
          </div>

          <div className="flex items-center gap-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-10 rounded-full p-0">
                  <Avatar className="h-9 w-9 border border-neutral-200">
                    <AvatarImage src={user.photoURL || ''} alt={user.displayName || ''} />
                    <AvatarFallback><UserIcon className="h-5 w-5" /></AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{user.displayName}</p>
                    <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-8">
        {/* Welcome Section */}
        <section className="space-y-1">
          <h2 className="text-3xl font-bold tracking-tight">
            Hello, {user.displayName?.split(' ')[0]}
          </h2>
          <div className="flex items-center gap-2 text-neutral-500">
            <Calendar className="h-4 w-4" />
            <span className="text-sm font-medium">{format(new Date(), 'EEEE, MMMM do')}</span>
          </div>
        </section>

        {/* Stats & Filters */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-white border-none shadow-sm">
            <CardContent className="p-4 flex flex-col justify-center items-center text-center">
              <span className="text-3xl font-bold text-primary">{todos.length}</span>
              <span className="text-xs font-medium text-neutral-500 uppercase tracking-wider">Total Tasks</span>
            </CardContent>
          </Card>
          <Card className="bg-white border-none shadow-sm">
            <CardContent className="p-4 flex flex-col justify-center items-center text-center">
              <span className="text-3xl font-bold text-green-600">{completedCount}</span>
              <span className="text-xs font-medium text-neutral-500 uppercase tracking-wider">Completed</span>
            </CardContent>
          </Card>
          <Card className="bg-white border-none shadow-sm">
            <CardContent className="p-4 flex flex-col justify-center items-center text-center">
              <span className="text-3xl font-bold text-orange-500">{todos.length - completedCount}</span>
              <span className="text-xs font-medium text-neutral-500 uppercase tracking-wider">Pending</span>
            </CardContent>
          </Card>
        </section>

        {/* Add Todo Form */}
        <form onSubmit={handleAddTodo} className="relative group">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <Plus className="h-5 w-5 text-neutral-400 group-focus-within:text-primary transition-colors" />
          </div>
          <Input
            type="text"
            placeholder="Add a new task..."
            value={newTodo}
            onChange={(e) => setNewTodo(e.target.value)}
            className="pl-12 h-14 text-lg bg-white border-none shadow-sm focus-visible:ring-2 focus-visible:ring-primary transition-all"
          />
          <Button 
            type="submit" 
            disabled={!newTodo.trim()}
            className="absolute right-2 top-2 h-10 px-4"
          >
            Add
          </Button>
        </form>

        {/* Search & Filter Controls */}
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
            <Input 
              placeholder="Search tasks..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-10 bg-white border-none shadow-sm"
            />
          </div>
          
          <div className="flex bg-white p-1 rounded-lg shadow-sm border border-neutral-100">
            {(['all', 'active', 'completed'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                  filter === f 
                    ? 'bg-primary text-white shadow-sm' 
                    : 'text-neutral-500 hover:text-neutral-900'
                }`}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Todo List */}
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {filteredTodos.length > 0 ? (
              filteredTodos.map((todo) => (
                <motion.div
                  key={todo.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                >
                  <Card className={`group border-none shadow-sm transition-all hover:shadow-md ${todo.completed ? 'bg-neutral-50/50' : 'bg-white'}`}>
                    <CardContent className="p-4 flex items-center gap-4">
                      <button 
                        onClick={() => toggleTodo(todo)}
                        className="flex-shrink-0 focus:outline-none"
                      >
                        {todo.completed ? (
                          <CheckCircle2 className="h-6 w-6 text-green-500 fill-green-50" />
                        ) : (
                          <Circle className="h-6 w-6 text-neutral-300 hover:text-primary transition-colors" />
                        )}
                      </button>
                      
                      <div className="flex-grow min-w-0">
                        <p className={`text-base font-medium truncate transition-all ${
                          todo.completed ? 'text-neutral-400 line-through' : 'text-neutral-900'
                        }`}>
                          {todo.text}
                        </p>
                        {todo.createdAt && (
                          <p className="text-[10px] text-neutral-400 font-medium uppercase tracking-wider mt-0.5">
                            {format(todo.createdAt.toDate(), 'h:mm a')}
                          </p>
                        )}
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteTodo(todo.id)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-neutral-400 hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </CardContent>
                  </Card>
                </motion.div>
              ))
            ) : (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="py-20 text-center space-y-4"
              >
                <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mx-auto">
                  <Filter className="h-8 w-8 text-neutral-300" />
                </div>
                <div className="space-y-1">
                  <p className="text-lg font-medium text-neutral-900">No tasks found</p>
                  <p className="text-sm text-neutral-500">
                    {searchQuery ? "Try a different search term" : "Start your day by adding a task above"}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Footer / Quick Actions */}
      <footer className="fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-neutral-50 to-transparent pointer-events-none">
        <div className="max-w-3xl mx-auto flex justify-center pointer-events-auto">
          {completedCount > 0 && filter === 'completed' && (
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => {
                const completed = todos.filter(t => t.completed);
                completed.forEach(t => deleteTodo(t.id));
              }}
              className="bg-white shadow-lg border-neutral-200"
            >
              Clear all completed
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
