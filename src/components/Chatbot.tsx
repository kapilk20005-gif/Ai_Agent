import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '../types';
import { 
  Send, Bot, User, CornerDownLeft, Sparkles, MessageSquare, 
  HelpCircle, AlertCircle, FileSpreadsheet, Scale
} from 'lucide-react';

interface ChatbotProps {
  onSelectInvoice: (invoiceId: string) => void;
}

export default function Chatbot({ onSelectInvoice }: ChatbotProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      sender: 'agent',
      text: `### Hello, I am the **Adani FinSentry AI Agent**! 
I have real-time full access to the active spend ledger, vendor risk statistics, continuous learning feedback loops, and mock government GST registration portals.

Ask me questions like:
- "Show me top 2 anomalies observed in duplicate Invoice"
- "Are there any suspended vendor GST registrations?"
- "Verify matrix logistics mathematics and tax rates"
- "What is the spend profile of TechZone Systems Pvt Ltd?"
- "Provide a summary of all high risk violations"`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-user`,
      sender: 'user',
      text: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setIsLoading(true);

    try {
      const chatHistory = [...messages, userMsg].map(m => ({
        sender: m.sender,
        text: m.text
      }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: chatHistory })
      });

      const data = await res.json();
      
      const agentMsg: ChatMessage = {
        id: `msg-${Date.now()}-agent`,
        sender: 'agent',
        text: data.reply || "I encountered an issue analyzing your ledger. Please try asking again.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, agentMsg]);
    } catch (error) {
      console.error("Chat failure:", error);
      const errorMsg: ChatMessage = {
        id: `msg-${Date.now()}-error`,
        sender: 'agent',
        text: "My apologies, I am temporarily disconnected from the live ledger database. Please ensure the full-stack server is running and try again.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSendMessage(inputText);
    }
  };

  // Pre-configured questions
  const SUGGESTED_QUERIES = [
    { label: "Top 2 duplicate anomalies", text: "Show me top 2 anomalies observed in duplicate Invoice" },
    { label: "Check suspended GSTINs", text: "Are there any suspended vendor GST registrations on the portal?" },
    { label: "Audit Matrix Logistics arithmetic", text: "Verify matrix logistics mathematics, tax rates, and arithmetic discrepancy" },
    { label: "TechZone Spend Profile", text: "What is the spend profile and price anomalies of TechZone Systems?" }
  ];

  // Helper to custom render simple Markdown in chat messages
  const renderMarkdown = (text: string) => {
    // Process markdown headers, bold, tables, lists
    const lines = text.split('\n');
    let inTable = false;
    let tableRows: string[][] = [];

    return lines.map((line, idx) => {
      // Bold matching
      let formattedLine = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      formattedLine = formattedLine.replace(/\*(.*?)\*/g, '<em>$1</em>');

      // Table formatting check
      if (line.trim().startsWith('|') && line.includes('-|-')) {
        return null; // Skip table header lines separator
      }

      if (line.trim().startsWith('|')) {
        inTable = true;
        const columns = line.split('|').map(c => c.trim()).filter((_, i, arr) => i > 0 && i < arr.length - 1);
        tableRows.push(columns);
        
        // If next line is not a table, render the full table accumulated
        const nextLine = lines[idx + 1];
        if (!nextLine || !nextLine.trim().startsWith('|')) {
          inTable = false;
          const rowsToRender = [...tableRows];
          tableRows = [];
          
          return (
            <div key={`table-${idx}`} className="overflow-x-auto my-3 border border-white/10 rounded-lg shadow-sm bg-[#161618]">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-[#0A0A0B] border-b border-white/10 text-gray-400 font-bold">
                    {rowsToRender[0].map((header, hIdx) => (
                      <th key={hIdx} className="p-2">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-gray-300">
                  {rowsToRender.slice(1).map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-white/5">
                      {row.map((cell, cellIdx) => (
                        <td key={cellIdx} className="p-2 font-medium" dangerouslySetInnerHTML={{ __html: cell }} />
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return null;
      }

      // Header matching
      if (line.startsWith('### ')) {
        return <h4 key={idx} className="text-sm font-bold text-white mt-3 mb-1" dangerouslySetInnerHTML={{ __html: formattedLine.replace('### ', '') }} />;
      }
      if (line.startsWith('## ')) {
        return <h3 key={idx} className="text-md font-extrabold text-blue-400 mt-4 mb-2" dangerouslySetInnerHTML={{ __html: formattedLine.replace('## ', '') }} />;
      }
      if (line.startsWith('# ')) {
        return <h2 key={idx} className="text-lg font-black text-white mt-4 mb-2" dangerouslySetInnerHTML={{ __html: formattedLine.replace('# ', '') }} />;
      }

      // List matching
      if (line.trim().startsWith('- ')) {
        return (
          <li key={idx} className="ml-4 list-disc text-gray-300 mb-1 leading-relaxed" dangerouslySetInnerHTML={{ __html: formattedLine.replace(/^\s*-\s+/, '') }} />
        );
      }

      // Paragraph
      return (
        <p key={idx} className="text-gray-300 leading-relaxed mb-2" dangerouslySetInnerHTML={{ __html: formattedLine }} />
      );
    });
  };

  return (
    <div id="chatbot-component" className="bg-[#161618] rounded-2xl border border-white/10 shadow-sm overflow-hidden flex flex-col h-[70vh]">
      
      {/* Bot Chat Header */}
      <div className="p-4 bg-[#0A0A0B] text-white flex items-center justify-between shrink-0 border-b border-white/10">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-blue-500/20 text-blue-400 rounded-xl">
            <Bot className="h-5 w-5 animate-pulse" />
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider flex items-center">
              FinSentry Audit Agent
              <span className="ml-2 w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-ping"></span>
            </h4>
            <p className="text-[10px] text-gray-400 font-semibold">Ledger intelligence assistant powered by Gemini 3.5</p>
          </div>
        </div>
        <Sparkles className="h-4 w-4 text-blue-400" />
      </div>

      {/* Messages Scroll Area */}
      <div id="chat-messages" className="flex-1 overflow-y-auto p-5 bg-[#0A0A0B] space-y-4">
        {messages.map((m) => {
          const isAgent = m.sender === 'agent';
          return (
            <div 
              key={m.id} 
              className={`flex items-start space-x-2.5 max-w-[85%] ${isAgent ? '' : 'ml-auto flex-row-reverse space-x-reverse'}`}
            >
              <div className={`p-2 rounded-xl shrink-0 ${isAgent ? 'bg-blue-500/20 text-blue-400' : 'bg-[#161618] border border-white/10 text-gray-300'}`}>
                {isAgent ? <Bot className="h-4 w-4" /> : <User className="h-4 w-4" />}
              </div>
              
              <div className={`p-4 rounded-2xl border text-xs shadow-sm ${
                isAgent 
                  ? 'bg-[#161618] border-white/5 rounded-tl-sm text-gray-200' 
                  : 'bg-blue-600 border-blue-500 rounded-tr-sm text-white'
              }`}>
                {isAgent ? (
                  renderMarkdown(m.text)
                ) : (
                  <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
                )}
                
                <span className={`text-[9px] font-semibold block mt-2 text-right ${isAgent ? 'text-gray-400' : 'text-blue-200'}`}>
                  {m.timestamp}
                </span>
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-start space-x-2.5 max-w-[80%]">
            <div className="p-2 bg-blue-500/20 text-blue-400 rounded-xl">
              <Bot className="h-4 w-4" />
            </div>
            <div className="bg-[#161618] border border-white/5 p-4 rounded-2xl rounded-tl-sm text-xs shadow-sm text-gray-400 flex items-center space-x-2">
              <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></span>
              <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce delay-100"></span>
              <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce delay-200"></span>
              <span className="text-gray-400 font-semibold pl-1">Analyzing invoice matching patterns...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Quick Chips */}
      <div id="quick-query-chips" className="p-3 bg-[#0A0A0B] border-t border-white/10 shrink-0 overflow-x-auto flex items-center space-x-2 select-none">
        <span className="text-[10px] text-gray-400 font-bold uppercase whitespace-nowrap mr-1 flex items-center">
          <HelpCircle className="h-3 w-3 mr-0.5" /> Ask Agent:
        </span>
        {SUGGESTED_QUERIES.map((q, idx) => (
          <button
            key={idx}
            onClick={() => handleSendMessage(q.text)}
            disabled={isLoading}
            className="px-2.5 py-1.5 bg-[#161618] hover:bg-white/10 border border-white/10 rounded-full font-bold text-[10px] text-gray-300 hover:text-white transition-all cursor-pointer whitespace-nowrap active:scale-95"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Typing input bar */}
      <div id="chat-input-bar" className="p-4 bg-[#161618] border-t border-white/10 shrink-0 flex items-center space-x-3">
        <input 
          type="text"
          placeholder="Ask FinSentry about spend compliance, duplicates, math discrepancies, HSN rates..."
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyPress={handleKeyPress}
          disabled={isLoading}
          className="flex-1 text-xs border border-white/10 rounded-xl p-3 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-[#0A0A0B] text-white"
        />
        <button 
          onClick={() => handleSendMessage(inputText)}
          disabled={!inputText.trim() || isLoading}
          className="p-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>

    </div>
  );
}
