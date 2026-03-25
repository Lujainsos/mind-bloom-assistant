import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Heart, Send, Clock, ArrowLeft, Menu, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import mascotImg from "@/assets/mascot.jpg";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

const SESSION_LIMIT_MINUTES = 25;

const welcomeMessage: Message = {
  id: "welcome",
  role: "assistant",
  content: "Hi there! 💜 I'm MindEase, your mental wellness companion. I'm here to listen and support you. How are you feeling today?",
  timestamp: new Date(),
};

const Chat = () => {
  const [messages, setMessages] = useState<Message[]>([welcomeMessage]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [sessionStart] = useState(new Date());
  const [timeLeft, setTimeLeft] = useState(SESSION_LIMIT_MINUTES * 60);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - sessionStart.getTime()) / 1000);
      const remaining = Math.max(0, SESSION_LIMIT_MINUTES * 60 - elapsed);
      setTimeLeft(remaining);
    }, 1000);
    return () => clearInterval(timer);
  }, [sessionStart]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || timeLeft === 0 || isTyping) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
      timestamp: new Date(),
    };

    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput("");
    setIsTyping(true);

    try {
      // Send conversation history (excluding welcome meta) to edge function
      const historyForAI = updatedMessages
        .filter((m) => m.id !== "welcome" || m.role === "assistant")
        .map((m) => ({ role: m.role, content: m.content }));

      const { data, error } = await supabase.functions.invoke("gemini-chat", {
        body: { messages: historyForAI },
      });

      const reply = error ? "I'm having trouble connecting right now. Please try again in a moment. 💜" : data.reply;

      const botMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: reply,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: "Something went wrong. I'm still here for you — please try again. 💜",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const isSessionExpired = timeLeft === 0;

  return (
    <div className="h-screen flex bg-background">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 fixed md:relative z-40 w-72 h-full bg-card border-r flex flex-col transition-transform`}>
        <div className="p-4 border-b flex items-center gap-3">
          <img src={mascotImg} alt="MindEase" className="w-10 h-10 rounded-full object-cover" />
          <div>
            <h2 className="font-display font-bold text-foreground">MindEase</h2>
            <p className="text-xs text-muted-foreground">Your therapy companion</p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden ml-auto text-muted-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 p-4 space-y-3">
          <div className="bg-muted rounded-xl p-3">
            <p className="text-xs font-medium text-muted-foreground mb-1">Current Session</p>
            <div className="flex items-center gap-2">
              <Clock className={`h-4 w-4 ${timeLeft < 300 ? 'text-destructive' : 'text-primary'}`} />
              <span className={`font-display font-bold text-lg ${timeLeft < 300 ? 'text-destructive' : 'text-foreground'}`}>
                {formatTime(timeLeft)}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {isSessionExpired ? "Session ended" : "remaining"}
            </p>
          </div>
          {isSessionExpired && (
            <Link to="/pricing">
              <Button className="w-full font-display font-bold shadow-soft" size="sm">
                Upgrade for Unlimited
              </Button>
            </Link>
          )}
        </div>
        <div className="p-4 border-t">
          <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-muted-foreground" onClick={() => navigate("/")}>
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Button>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        <div className="h-14 border-b flex items-center px-4 gap-3">
          <button onClick={() => setSidebarOpen(true)} className="md:hidden text-muted-foreground">
            <Menu className="h-5 w-5" />
          </button>
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Heart className="h-5 w-5 text-primary fill-primary" />
          <span className="font-display font-bold text-foreground">MindEase Session</span>
          <span className="ml-auto text-sm text-muted-foreground font-display font-medium md:hidden">
            {formatTime(timeLeft)}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div className={`max-w-[80%] md:max-w-[65%] rounded-2xl px-4 py-3 ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-br-md"
                    : "bg-muted text-foreground rounded-bl-md"
                }`}>
                  <p className="text-sm leading-relaxed">{msg.content}</p>
                  <p className={`text-[10px] mt-1 ${msg.role === "user" ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-muted-foreground/40 rounded-full animate-pulse-soft" />
                  <span className="w-2 h-2 bg-muted-foreground/40 rounded-full animate-pulse-soft" style={{ animationDelay: '0.2s' }} />
                  <span className="w-2 h-2 bg-muted-foreground/40 rounded-full animate-pulse-soft" style={{ animationDelay: '0.4s' }} />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {isSessionExpired ? (
          <div className="p-4 border-t text-center">
            <p className="text-muted-foreground text-sm mb-3">Your free session has ended.</p>
            <Link to="/pricing">
              <Button className="font-display font-bold shadow-soft">
                Upgrade for Unlimited Sessions — $9.99/mo
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSend} className="p-4 border-t flex gap-3">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Share what's on your mind..."
              className="flex-1"
              disabled={isTyping}
            />
            <Button type="submit" size="icon" disabled={!input.trim() || isTyping}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};

export default Chat;
