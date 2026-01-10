"use client";

import React, { useEffect, useState, useRef } from "react";
import { Loader2, Send, Search, LogOut, MessageSquare, Bell, BellOff, ArrowLeft } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useRouter } from "next/navigation";

// Base64 helper for VAPID key
function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const VAPID_PUBLIC_KEY = "BKhMypJLeFw8o6Yi6py-5zeDBTToZR_XLRfnl2AdZ7Gg2pQeEVGl6RkbeLhQp8oPRw1vjEDLMjq6L6X3kKU5bO0";

type Profile = {
  id: string;
  full_name?: string;
  avatar_url?: string;
  email?: string;
};

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
};

export default function ChatPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [users, setUsers] = useState<Profile[]>([]);
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSidebar, setShowSidebar] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auth check
  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
      } else {
        setUser(user);
        fetchUsers(user.id);
      }
    };
    checkUser();
  }, [router]);

  // Fetch users (other than current user)
  const fetchUsers = async (currentUserId: string) => {
    try {
      setError(null);
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('full_name, id')
        .neq('id', currentUserId);

      if (error) throw error;
      if (profiles) setUsers(profiles);
    } catch (err: any) {
      console.error("Error fetching profiles:", err);
      setError(err.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  // Fetch messages when a user is selected
  useEffect(() => {
    if (!user || !selectedUser) {
      setMessages([]);
      return;
    }

    // Generate a unique conversation ID based on user IDs
    const conversation_id = [user.id, selectedUser.id].sort().join("_");

    const fetchMessages = async () => {
      try {
        const res = await fetch(`/api/messages?conversation_id=${conversation_id}`);
        const data = await res.json();

        if (!res.ok) {
          console.error("Fetch messages error:", data.error);
          setMessages([]);
          return;
        }

        setMessages(Array.isArray(data) ? data : []);
        scrollToBottom();
      } catch (err) {
        console.error("Fetch messages catch:", err);
        setMessages([]);
      }
    };

    fetchMessages();

    // Real-time subscription
    const channel = supabase
      .channel(`chat:${conversation_id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversation_id}`
      }, (payload) => {
        setMessages(prev => [...prev, payload.new as Message]);
        scrollToBottom();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, selectedUser]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  const sendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newMessage.trim() || !user || !selectedUser || sending) return;

    const conversation_id = [user.id, selectedUser.id].sort().join("_");
    const content = newMessage.trim();
    setNewMessage("");
    setSending(true);

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation_id,
          sender_id: user.id,
          recipient_id: selectedUser.id,
          content
        })
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to send message");
      }

      scrollToBottom();
    } catch (error: any) {
      console.error("Send error:", error);
      alert(error.message || "Failed to send message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  // Push Notification Setup
  const setupNotifications = async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      alert("Push notifications are not supported in this browser.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return;

      const registration = await navigator.serviceWorker.register("/sw.js");
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
      });

      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription, user_id: user.id })
      });

      setNotificationsEnabled(true);
    } catch (error) {
      console.error("Notification setup error:", error);
    }
  };

  const filteredUsers = users.filter(u => {
    const name = u.full_name || "Unknown User";
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-mesh flex items-center justify-center">
        <Loader2 className="w-12 h-12 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-mesh overflow-hidden">
      {/* Sidebar */}
      <div className={`${showSidebar ? 'w-full md:w-80 lg:w-96' : 'w-0'} bg-white/5 backdrop-blur-xl border-r border-white/10 flex flex-col transition-all duration-300 z-20`}>
        <div className="p-6 flex items-center justify-between border-b border-white/10">
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <MessageSquare className="text-blue-500" />
            <span className="text-gradient">Messages</span>
          </h1>
          <button onClick={handleLogout} className="p-2 text-zinc-400 hover:text-white transition-colors">
            <LogOut size={20} />
          </button>
        </div>

        <div className="p-4">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-blue-500 transition-colors" size={18} />
            <input
              type="text"
              placeholder="Search people..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-2xl py-2.5 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 space-y-1 custom-scrollbar">
          {error ? (
            <div className="p-6 text-center space-y-4">
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                <p className="font-bold mb-1">Database Error</p>
                <p className="opacity-80">{error}</p>
              </div>
              {error.includes("profiles") && (
                <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/20 text-left">
                  <p className="text-xs font-bold text-blue-400 uppercase tracking-widest mb-2">Setup Required</p>
                  <p className="text-xs text-zinc-400 leading-relaxed mb-3">
                    The 'profiles' table is missing. Please run the SQL setup in your Supabase dashboard.
                  </p>
                  <button
                    onClick={() => window.open('https://supabase.com/dashboard/project/_/editor', '_blank')}
                    className="text-xs text-white bg-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-500 transition-all font-medium"
                  >
                    Open SQL Editor
                  </button>
                </div>
              )}
              <button
                onClick={() => user && fetchUsers(user.id)}
                className="text-xs text-zinc-400 hover:text-white transition-colors"
              >
                Try Again
              </button>
            </div>
          ) : (
            <>
              {filteredUsers.map(u => (
                <button
                  key={u.id}
                  onClick={() => {
                    setSelectedUser(u);
                    if (window.innerWidth < 768) setShowSidebar(false);
                  }}
                  className={`w-full flex items-center gap-3 p-4 rounded-2xl transition-all ${selectedUser?.id === u.id ? 'bg-blue-600/20 border border-blue-500/30' : 'hover:bg-white/5 border border-transparent'
                    }`}
                >
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg">
                    {(u.full_name || "U").charAt(0).toUpperCase()}
                  </div>
                  <div className="text-left overflow-hidden">
                    <p className="text-white font-medium truncate">{u.full_name || "Unknown User"}</p>
                    <p className="text-zinc-500 text-xs truncate">Click to start chatting</p>
                  </div>
                </button>
              ))}
              {filteredUsers.length === 0 && (
                <div className="text-center py-12">
                  <p className="text-zinc-500">No users found</p>
                </div>
              )}
            </>
          )}
        </div>

        <div className="p-4 border-t border-white/10 bg-black/20">
          <button
            onClick={setupNotifications}
            className={`w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-medium transition-all ${notificationsEnabled ? 'text-green-400' : 'bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10'
              }`}
          >
            {notificationsEnabled ? <Bell size={18} /> : <BellOff size={18} />}
            {notificationsEnabled ? 'Notifications Active' : 'Enable Push Notifications'}
          </button>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        {selectedUser ? (
          <>
            {/* Header */}
            <div className="h-20 bg-white/5 backdrop-blur-xl border-b border-white/10 flex items-center px-6 justify-between">
              <div className="flex items-center gap-4">
                <button
                  className="md:hidden text-white"
                  onClick={() => setShowSidebar(true)}
                >
                  <ArrowLeft size={24} />
                </button>
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold">
                  {(selectedUser.full_name)?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-white font-bold">{selectedUser.full_name}</h2>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
                    <p className="text-zinc-500 text-xs">Online</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
              {Array.isArray(messages) && messages.map((msg, idx) => {
                const isOwn = msg.sender_id === user.id;
                return (
                  <div key={msg.id || idx} className={`flex ${isOwn ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
                    <div className={`max-w-[75%] px-4 py-3 rounded-2xl shadow-lg ${isOwn
                      ? 'bg-blue-600 text-white rounded-tr-none'
                      : 'glass text-zinc-200 rounded-tl-none'
                      }`}>
                      <p className="text-[15px] leading-relaxed break-words">{msg.content}</p>
                      <p className={`text-[10px] mt-1.5 font-medium opacity-50 ${isOwn ? 'text-blue-100' : 'text-zinc-400'}`}>
                        {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
              {(Array.isArray(messages) && messages.length === 0) && (
                <div className="h-full flex items-center justify-center flex-col text-zinc-500 space-y-4">
                  <div className="w-16 h-16 rounded-3xl glass flex items-center justify-center">
                    <MessageSquare size={32} />
                  </div>
                  <p>No messages yet. Say hello!</p>
                </div>
              )}
            </div>

            {/* Input */}
            <div className="p-6">
              <form
                onSubmit={sendMessage}
                className="glass rounded-3xl p-2 flex items-center gap-2 focus-within:ring-2 focus-within:ring-blue-500/50 transition-all"
              >
                <input
                  type="text"
                  placeholder="Type a message..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  className="flex-1 bg-transparent border-none outline-none text-white px-4 py-2 placeholder:text-zinc-600"
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim() || sending}
                  className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:scale-95 text-white p-3 rounded-2xl transition-all"
                >
                  {sending ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center text-zinc-500 space-y-6">
            <div className="w-24 h-24 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-500">
              <MessageSquare size={48} />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-white">Your Conversations</h2>
              <p className="max-w-xs mx-auto">Select a friend from the sidebar to start chatting in real-time.</p>
            </div>
            {!showSidebar && (
              <button
                onClick={() => setShowSidebar(true)}
                className="md:hidden px-6 py-3 bg-blue-600 text-white rounded-2xl font-medium"
              >
                Show Users
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}