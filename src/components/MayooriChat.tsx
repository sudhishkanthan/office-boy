import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, Send, X, Bot, Sparkles, ArrowRight } from 'lucide-react';
import { Task, Staff, Client, Attendance, Workflow } from '../types/task';
import { cn } from '../lib/utils';

interface MessageOption {
  label: string;
  action: () => void;
}

interface MayooriChatProps {
  tasks: Task[];
  staffList: Staff[];
  clients: Client[];
  workflows: Workflow[];
  attendance: Attendance[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  companyGeminiApiKey?: string;
}

interface Message {
  id: string;
  sender: 'user' | 'mayoori';
  text: string;
  timestamp: Date;
  options?: MessageOption[];
}

const SUGGESTIONS = [
  { text: "📋 Show active pipeline summary", label: "Pipeline Summary" },
  { text: "👥 Who is present today?", label: "Attendance" },
  { text: "💼 List all registered clients", label: "Clients List" },
  { text: "⚠️ Any critical or high tasks?", label: "Critical Tasks" },
  { text: "🦚 What else can you do?", label: "Mascot Info" }
];

const ACCOUNTING_KNOWLEDGE: Record<string, string> = {
  "43b": `**Section 43B(h) of the Income Tax Act** 📋:
* **Rule**: Any sum payable to a micro or small enterprise (MSME) beyond the time limit specified in Section 15 of the MSMED Act, 2006, is disallowed as an expense in the current financial year. It will only be allowed in the year the payment is actually made.
* **Payment Due Dates**:
  * **With Agreement**: Maximum **45 days** from acceptance.
  * **Without Agreement**: Maximum **15 days** from acceptance.
* **Impact**: Delayed payments lead to higher tax liability at year-end. Note that this rule does NOT apply to medium enterprises.`,

  "msme": `**MSME Classification & Payment Rules (Section 43B(h))** 📋:
* **Micro Enterprise**: Investment ≤ ₹1 Crore, Turnover ≤ ₹5 Crore.
* **Small Enterprise**: Investment ≤ ₹10 Crore, Turnover ≤ ₹50 Crore.
* **Medium Enterprise**: Investment ≤ ₹50 Crore, Turnover ≤ ₹250 Crore.
* **Critical Compliance**: Payments to Micro & Small enterprises must be paid within **15 days** (no agreement) or **45 days** (written agreement). Delayed payments disallow deductions under Section 43B(h) of the Income Tax Act.`,

  "as 2": `**AS 2 (Valuation of Inventories / Ind AS 2)** 📊:
* **Rule**: Inventories must be valued at the **lower of Cost and Net Realizable Value (NRV)**.
* **Cost Components**: Purchase cost, conversion cost, and other costs incurred to bring inventory to its present location and condition. (Excludes abnormal waste, storage cost, administrative overheads).
* **Valuation Formulas**: FIFO (First-In, First-Out) or Weighted Average Cost. LIFO is prohibited.`,

  "as 10": `**AS 10 (Property, Plant, and Equipment / Ind AS 16)** 🏗️:
* **Rule**: Governs the recognition, capitalization, and depreciation of tangible assets.
* **Recognition**: Asset is recognized if it is probable that future economic benefits will flow to the enterprise and cost can be measured reliably.
* **Depreciation**: Systematic allocation of the depreciable amount over its useful life (SLM or WDV). Scrap value and useful lives must be reviewed periodically.`,

  "as 9": `**AS 9 (Revenue Recognition / Ind AS 115)** 💰:
* **Rule**: Governs recognition of revenue in the income statement.
* **Key Recognition Criteria**:
  * **Sale of Goods**: Revenue is recognized when significant risks and rewards of ownership are transferred to the buyer.
  * **Rendering of Services**: Recognized using the percentage of completion method or completed contract method.
  * **Interest, Royalties, Dividends**: Recognized on time proportion, accrual, and right-to-receive bases respectively.`,

  "as 3": `**AS 3 (Cash Flow Statements / Ind AS 7)** 💸:
* **Rule**: Financial statements must include a Cash Flow statement reporting cash inflows and outflows categorized into:
  1. **Operating Activities**: Principal revenue-producing activities of the enterprise.
  2. **Investing Activities**: Acquisition and disposal of long-term assets and other investments.
  3. **Financing Activities**: Activities resulting in changes in size/composition of owner equity and borrowings.`,

  "as 1": `**AS 1 (Disclosure of Accounting Policies / Ind AS 1)** 📜:
* **Rule**: Requires disclosure of significant accounting policies adopted in preparing financial statements.
* **Fundamental Assumptions**:
  * **Going Concern**: The enterprise will continue operations in the foreseeable future.
  * **Consistency**: Accounting policies are followed consistently from one period to another.
  * **Accrual**: Revenues and costs are recognized as they are earned or incurred.`,

  "as 26": `**AS 26 (Intangible Assets / Ind AS 38)** 💡:
* **Rule**: Prescribes treatment for intangible assets (goodwill, patents, software).
* **Capitalization**: Capitalize only if future benefits are probable and cost is measurable.
* **Internally Generated Goodwill**: Must NOT be capitalized.
* **Amortization**: Amortized over its useful life, usually not exceeding 10 years unless justified.`,

  "gstr-1": `**GSTR-1 Compliance** 📑:
* **Purpose**: Monthly or quarterly return listing all outward supplies of goods and services (sales).
* **Due Date**: 
  * **Monthly**: **11th day** of the succeeding month.
  * **Quarterly (QRMP)**: **13th day** of the month following the quarter.
* **Impact**: GSTR-1 files feed into the buyers' GSTR-2B automatically for Input Tax Credit claims.`,

  "gstr-3b": `**GSTR-3B Compliance** 📑:
* **Purpose**: Self-declared summary return showing sales, Input Tax Credit (ITC) claimed, and net tax liability paid.
* **Due Date**: 
  * **Monthly**: **20th day** of the succeeding month.
  * **Quarterly (QRMP)**: **22nd or 24th day** (depending on state) of the month following the quarter.
* **Payment**: Net tax liability must be paid in cash/ITC ledger balance before filing GSTR-3B.`,

  "itc": `**Input Tax Credit (ITC) Rules - Section 16** 🔄:
* **Eligibility Rules**:
  1. Possession of a valid Tax Invoice or Debit Note.
  2. Goods or services must have been actually received.
  3. Supplier must have paid the tax to the government (reflected in GSTR-2B).
  4. Recipient must file GSTR-3B.
  5. 180-day Rule: Payment to supplier must be made within 180 days from invoice date, otherwise credit is reversed with interest.`
};

export default function MayooriChat({ tasks, staffList, clients, workflows, attendance, setTasks, companyGeminiApiKey }: MayooriChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'mayoori',
      text: "Hello! I am **Mayoori** 🦚, your OBSS AI Assistant. I can help you monitor tasks, check staff attendance, analyze pipelines, and answer questions. Try asking one of the suggested prompts below or type your custom query!",
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const getTodayDateStr = () => {
    return new Date().toISOString().split('T')[0];
  };

  // Rule-based NLP fallback when Gemini API key is not configured/default
  const getLocalResponse = (query: string): string => {
    const q = query.toLowerCase().trim();

    // 1. Basic greetings
    if (q === 'hi' || q === 'hello' || q === 'hey' || q === 'greetings' || q.startsWith('hi ') || q.startsWith('hello ') || q.startsWith('hey ')) {
      return `Hello! I am **Mayoori** 🦚. How can I help you today? You can ask me to show pipeline summaries, present staff, list clients, or check task status updates!`;
    }

    if (q.includes('good morning') || q.includes('good afternoon') || q.includes('good evening')) {
      return `Good day! I am **Mayoori** 🦚. Hope you are having a wonderful day. What can I do for you in the office manager console today?`;
    }

    // 2. Who are you / Mascot identity
    if (q.includes('who are you') || q.includes('who is mayoori') || q.includes('what is your name') || q.includes('what are you')) {
      return `I am **Mayoori** 🦚, the colorful mascot and AI helper for Nexus Path Studios! I am built directly into OBSS Office Boy to make managing your company's workflows, tasks, and attendance easy and fun.`;
    }

    // 3. Simple thank you
    if (q === 'thanks' || q === 'thank you' || q === 'thank' || q === 'ok' || q === 'okay' || q.includes('thank you') || q.includes('thanks')) {
      return `You are very welcome! Let me know if you need anything else. 🦚`;
    }

    // 4. Appreciation
    if (q.includes('awesome') || q.includes('great') || q.includes('nice') || q.includes('cool') || q.includes('good job') || q.includes('perfect')) {
      return `Thank you! I strive to be the most helpful peacock in the workspace. Let me know what we should work on next! 🦚`;
    }

    if (q.includes('attendance') || q.includes('present') || q.includes('staff') || q.includes('absent')) {
      const today = getTodayDateStr();
      const presentAttendance = attendance.filter(a => a.date === today);
      const activeStaff = staffList.filter(s => !s.isArchived);
      const presentStaffNames = presentAttendance.map(a => {
        const member = activeStaff.find(s => s.id === a.staffId);
        return member ? member.name : null;
      }).filter(Boolean);

      const absentStaff = activeStaff.filter(s => !presentAttendance.some(a => a.staffId === s.id));

      let reply = `Here is today's attendance summary 👥:\n\n`;
      reply += `* **Present**: ${presentStaffNames.length} / ${activeStaff.length} staff members present today.\n`;
      if (presentStaffNames.length > 0) {
        reply += `  * List: ${presentStaffNames.join(', ')}\n`;
      }
      if (absentStaff.length > 0) {
        reply += `* **Absent / Not Checked In**: ${absentStaff.map(s => s.name).join(', ')}\n`;
      }
      return reply;
    }

    if (q.includes('pipeline') || q.includes('summary') || q.includes('tasks') || q.includes('status')) {
      const active = tasks.filter(t => t.status !== 'Completed');
      const pending = tasks.filter(t => t.status === 'Pending');
      const progress = tasks.filter(t => t.status === 'In Progress');
      const review = tasks.filter(t => t.status === 'Review');
      const completed = tasks.filter(t => t.status === 'Completed');

      let reply = `Here is our current operations pipeline summary 📋:\n\n`;
      reply += `* **Pending Intake**: ${pending.length} tasks\n`;
      reply += `* **In Progress**: ${progress.length} tasks\n`;
      reply += `* **Under Review**: ${review.length} tasks\n`;
      reply += `* **Completed**: ${completed.length} tasks\n\n`;
      reply += `Total active (unfinished) tasks in queue: **${active.length}**.\n`;
      return reply;
    }

    if (q.includes('client')) {
      if (clients.length === 0) {
        return `There are currently no clients registered in the system 💼.`;
      }
      let reply = `Here are the registered client organizations 💼 (Total: ${clients.length}):\n\n`;
      clients.forEach((c, idx) => {
        const clientTasks = tasks.filter(t => t.clientId === c.id);
        reply += `${idx + 1}. **${c.name}** (${clientTasks.length} tasks allocated)\n`;
      });
      return reply;
    }

    if (q.includes('critical') || q.includes('high') || q.includes('overdue')) {
      const criticalTasks = tasks.filter(t => t.status !== 'Completed' && (t.priority === 'Critical' || t.priority === 'High'));
      if (criticalTasks.length === 0) {
        return `Great news! There are no active **Critical** or **High** priority tasks pending in the tracker right now 🎉.`;
      }
      let reply = `Here are the high-priority or critical tasks needing attention ⚠️:\n\n`;
      criticalTasks.forEach((t) => {
        const client = clients.find(c => c.id === t.clientId);
        reply += `* [${t.priority}] **${t.title}** (Client: ${client?.name || 'General'}, Due: ${t.dueDate})\n`;
      });
      return reply;
    }

    if (q.includes('what else') || q.includes('help') || q.includes('mascot')) {
      let reply = `Here is what we can do together 🦚:\n\n`;
      reply += `1. **Attendance Audits**: Ask "Who is present today?" to query real-time check-ins.\n`;
      reply += `2. **Pipeline Statistics**: Ask "Show active pipeline summary" to count statuses.\n`;
      reply += `3. **Client Directories**: Ask "List all registered clients" to view organizations.\n`;
      reply += `4. **Task Priorities**: Ask "Any critical tasks?" to pull high-priority mandates.\n\n`;
      reply += `*Tip: To unlock advanced conversations, set your \`GEMINI_API_KEY\` in the \`.env.local\` file!*`;
      return reply;
    }

    return `I hear you! To answer complex questions or chat freely, please set up your \`GEMINI_API_KEY\` inside the \`.env.local\` configuration file.\n\nIn the meantime, you can ask me about **attendance**, **pipeline statistics**, **clients**, or **critical tasks**! 🦚`;
  };

  const handleSend = async (textToSend: string) => {
    if (!textToSend.trim()) return;

    const userMsg: Message = {
      id: `msg-${Date.now()}-user`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    const q = textToSend.toLowerCase().trim();

    // 0. Greetings, mascot info, and appreciation local response
    const isGreeting = q === 'hi' || q === 'hello' || q === 'hey' || q === 'greetings' || q.startsWith('hi ') || q.startsWith('hello ') || q.startsWith('hey ') ||
                       q.includes('good morning') || q.includes('good afternoon') || q.includes('good evening') ||
                       q.includes('who are you') || q.includes('who is mayoori') || q.includes('what is your name') || q.includes('what are you') ||
                       q === 'thanks' || q === 'thank you' || q === 'thank' || q === 'ok' || q === 'okay' || q.includes('thank you') || q.includes('thanks') ||
                       q.includes('awesome') || q.includes('great') || q.includes('nice') || q.includes('cool') || q.includes('good job') || q.includes('perfect');

    if (isGreeting) {
      setTimeout(() => {
        const reply = getLocalResponse(textToSend);
        setMessages(prev => [...prev, {
          id: `msg-${Date.now()}-mayoori`,
          sender: 'mayoori',
          text: reply,
          timestamp: new Date()
        }]);
        setIsLoading(false);
      }, 400);
      return;
    }

    // 1. Check for Task Status Action intents (e.g. "change task status to completed")
    const isChangeStatus = q.includes('change') || q.includes('status') || q.includes('complete') || q.includes('move') || q.includes('set') || q.includes('update');
    let targetStatus: 'Pending' | 'In Progress' | 'Review' | 'Completed' | null = null;
    
    if (q.includes('completed') || q.includes('complete') || q.includes('finish') || q.includes('done')) {
      targetStatus = 'Completed';
    } else if (q.includes('review') || q.includes('under review')) {
      targetStatus = 'Review';
    } else if (q.includes('in progress') || q.includes('progress') || q.includes('active')) {
      targetStatus = 'In Progress';
    } else if (q.includes('pending') || q.includes('intake')) {
      targetStatus = 'Pending';
    }

    if (isChangeStatus && targetStatus) {
      // Find candidate tasks matching significant query words
      const words = q.split(/\s+/).filter(w => w.length > 3 && !['status', 'change', 'complete', 'completed', 'review', 'progress', 'pending', 'task', 'tasks', 'update', 'move', 'to'].includes(w));
      let matchedTask: Task | null = null;

      if (words.length > 0) {
        const matches = tasks.filter(t => words.some(w => t.title.toLowerCase().includes(w)));
        if (matches.length === 1) {
          matchedTask = matches[0];
        }
      }

      if (matchedTask) {
        const finalStatus = targetStatus;
        const taskToUpdate = matchedTask;
        setTasks(prev => prev.map(t => t.id === taskToUpdate.id ? { ...t, status: finalStatus } : t));
        
        setTimeout(() => {
          setMessages(prev => [...prev, {
            id: `msg-${Date.now()}-mayoori`,
            sender: 'mayoori',
            text: `Task **${taskToUpdate.title}** status updated to **${finalStatus}** successfully! 🎉`,
            timestamp: new Date()
          }]);
          setIsLoading(false);
        }, 550);
        return;
      }

      // If no unique task matched, list active tasks as clickable buttons
      const activeTasks = tasks.filter(t => t.status !== targetStatus);
      if (activeTasks.length === 0) {
        setTimeout(() => {
          setMessages(prev => [...prev, {
            id: `msg-${Date.now()}-mayoori`,
            sender: 'mayoori',
            text: `No active tasks found that can be updated to **${targetStatus}**.`,
            timestamp: new Date()
          }]);
          setIsLoading(false);
        }, 400);
        return;
      }

      const finalStatus = targetStatus;
      setTimeout(() => {
        setMessages(prev => [...prev, {
          id: `msg-${Date.now()}-mayoori`,
          sender: 'mayoori',
          text: `Which active task would you like to update to **${finalStatus}**?`,
          timestamp: new Date(),
          options: activeTasks.slice(0, 5).map(t => ({
            label: `Update "${t.title}" to ${finalStatus}`,
            action: () => {
              setTasks(prev => prev.map(item => item.id === t.id ? { ...item, status: finalStatus } : item));
              setMessages(prev => {
                const cleaned = prev.map(m => m.options ? { ...m, options: undefined } : m);
                return [...cleaned, {
                  id: `msg-${Date.now()}-user-action`,
                  sender: 'user',
                  text: `Update status of "${t.title}" to ${finalStatus}`,
                  timestamp: new Date()
                }, {
                  id: `msg-${Date.now()}-mayoori-action-success`,
                  sender: 'mayoori',
                  text: `Task **${t.title}** has been marked as **${finalStatus}** successfully! 🎉`,
                  timestamp: new Date()
                }];
              });
            }
          }))
        }]);
        setIsLoading(false);
      }, 550);
      return;
    }

    // 2. Check for Accounting Standards & MSME keywords
    let accKey = '';
    if (q.includes('43b') || q.includes('msme')) {
      accKey = q.includes('43b') ? '43b' : 'msme';
    } else if (q.includes('as 2') || q.includes('as2') || q.includes('inventory')) {
      accKey = 'as 2';
    } else if (q.includes('as 10') || q.includes('as10') || q.includes('depreciation') || q.includes('fixed asset')) {
      accKey = 'as 10';
    } else if (q.includes('as 9') || q.includes('as9') || q.includes('revenue recognition')) {
      accKey = 'as 9';
    } else if (q.includes('as 3') || q.includes('as3') || q.includes('cash flow')) {
      accKey = 'as 3';
    } else if (q.includes('as 1') || q.includes('as1') || q.includes('accounting policies')) {
      accKey = 'as 1';
    } else if (q.includes('as 26') || q.includes('as26') || q.includes('intangible')) {
      accKey = 'as 26';
    } else if (q.includes('gstr-1') || q.includes('gstr1')) {
      accKey = 'gstr-1';
    } else if (q.includes('gstr-3b') || q.includes('gstr3b')) {
      accKey = 'gstr-3b';
    } else if (q.includes('itc') || q.includes('input tax credit')) {
      accKey = 'itc';
    }

    if (accKey) {
      setTimeout(() => {
        setMessages(prev => [...prev, {
          id: `msg-${Date.now()}-mayoori`,
          sender: 'mayoori',
          text: ACCOUNTING_KNOWLEDGE[accKey],
          timestamp: new Date()
        }]);
        setIsLoading(false);
      }, 500);
      return;
    }

    // 3. Application guide overview
    if (q.includes('application') || q.includes('about') || q.includes('how to use') || q.includes('guide')) {
      setTimeout(() => {
        setMessages(prev => [...prev, {
          id: `msg-${Date.now()}-mayoori`,
          sender: 'mayoori',
          text: `**OBSS Office Boy Application Guide** 🦚:
* **Dashboard**: Real-time stats on staff attendance, active pipelines, and tasks status cards.
* **Tasks Tracker**: Grouped columns for Pending Intake, In Progress, Under Review, and Completed.
* **Team**: Manage employees, roles, and attendance records.
* **Billing**: Issue invoices and log ledger transactions.
* **Documents**: Shared drive folder matching tasks in Google Drive.`,
          timestamp: new Date()
        }]);
        setIsLoading(false);
      }, 500);
      return;
    }

    // 4. Fallback to Gemini if personal/company/env keys are available
    const customKey = (localStorage.getItem('user-gemini-key') || '').trim();
    const companyKey = (companyGeminiApiKey || '').trim();
    const envKey = (process.env.GEMINI_API_KEY || '').trim();
    const apiKey = customKey || companyKey || envKey;
    const isMockKey = !apiKey || apiKey === 'MY_GEMINI_API_KEY';

    try {
      if (isMockKey) {
        setTimeout(() => {
          const reply = getLocalResponse(textToSend);
          setMessages(prev => [...prev, {
            id: `msg-${Date.now()}-mayoori`,
            sender: 'mayoori',
            text: reply,
            timestamp: new Date()
          }]);
          setIsLoading(false);
        }, 600);
      } else {
        const systemPrompt = `You are "Mayoori" (meaning Peacock, the colorful and smart mascot of OBSS Office Boy).
You are an intelligent, friendly AI assistant built into the OBSS Office Boy application.
Your goal is to help the user manage office tasks, check staff attendance, monitor active pipelines, and answer questions.

Current Application Data:
- Tasks count: ${tasks.length}
- Tasks statuses:
  - Pending Intake: ${tasks.filter(t => t.status === 'Pending').length}
  - In Progress: ${tasks.filter(t => t.status === 'In Progress').length}
  - Under Review: ${tasks.filter(t => t.status === 'Review').length}
  - Completed: ${tasks.filter(t => t.status === 'Completed').length}
- Staff Members: ${staffList.map(s => `${s.name} (${s.role}${s.isArchived ? ', Archived' : ''})`).join(', ')}
- Attendance Checked-in count today: ${attendance.filter(a => a.date === getTodayDateStr()).length}
- Clients: ${clients.map(c => c.name).join(', ')}
- Workflows count: ${workflows.length}

Use this data to answer questions. If the user asks about attendance, list who is here. If they ask about tasks, list them. Be positive and occasionally use peacock emoji (🦚).`;

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `${systemPrompt}\n\nUser Question: ${textToSend}`
                  }
                ]
              }
            ],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 800
            }
          })
        });

        if (!response.ok) {
          throw new Error(`API error ${response.status}`);
        }

        const data = await response.json();
        const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text || "I apologize, I could not generate a response. Please check the API configuration.";

        setMessages(prev => [...prev, {
          id: `msg-${Date.now()}-mayoori`,
          sender: 'mayoori',
          text: textResult,
          timestamp: new Date()
        }]);
        setIsLoading(false);
      }
    } catch (err) {
      console.error("Gemini API Error:", err);
      setMessages(prev => [...prev, {
        id: `msg-${Date.now()}-mayoori`,
        sender: 'mayoori',
        text: `Error connecting to Gemini. Falling back to local responder:\n\n${getLocalResponse(textToSend)}`,
        timestamp: new Date()
      }]);
      setIsLoading(false);
    }
  };

  // Convert markdown bold to HTML tag or simple styles
  const formatText = (text: string) => {
    return text.split('\n').map((line, i) => {
      let formatted = line;
      const boldRegex = /\*\*(.*?)\*\*/g;
      formatted = formatted.replace(boldRegex, '<strong>$1</strong>');
      
      if (formatted.startsWith('* ')) {
        return <li key={i} className="ml-4 list-disc text-slate-800 mb-1" dangerouslySetInnerHTML={{ __html: formatted.substring(2) }} />;
      }
      return <p key={i} className="mb-2 leading-relaxed" dangerouslySetInnerHTML={{ __html: formatted }} />;
    });
  };

  return (
    <div className="fixed bottom-6 right-6 z-[9999] font-sans">
      {/* Floating Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-14 h-14 rounded-full flex items-center justify-center text-white shadow-2xl transition-all duration-300 transform active:scale-95 cursor-pointer relative p-0 overflow-hidden",
          isOpen 
            ? "bg-rose-500 hover:bg-rose-600 rotate-90" 
            : "hover:scale-105"
        )}
      >
        {isOpen ? (
          <X className="w-6 h-6" />
        ) : (
          <div className="w-full h-full rounded-full overflow-hidden relative">
            <img src="./Mayoori-bot.png" alt="Mayoori Chatbot" className="w-full h-full object-cover" />
            <span className="absolute top-0 right-0 flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#ffd133] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-[#ffd133]"></span>
            </span>
          </div>
        )}
      </button>

      {/* Chat Window */}
      {isOpen && (
        <div 
          style={{ 
            backgroundColor: '#ffffff', 
            borderColor: '#e2e8f0', 
            color: '#1e293b' 
          }}
          className="absolute bottom-18 right-0 w-[360px] h-[520px] rounded-2xl border shadow-2xl overflow-hidden flex flex-col animate-in fade-in slide-in-from-bottom-5 duration-300"
        >
          {/* Header */}
          <div 
            style={{ backgroundColor: '#215893' }}
            className="px-4 py-3 flex items-center gap-3 border-b border-[#215893]/10"
          >
            <div className="w-8 h-8 rounded-full overflow-hidden border border-white/20 bg-white">
              <img src="./Mayoori-bot.png" alt="Mayoori Chatbot" className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 text-left">
              <h3 className="text-xs font-black text-white uppercase tracking-wider leading-none flex items-center gap-1">
                Mayoori <Sparkles className="w-3 h-3 text-[#ffd133] animate-pulse" />
              </h3>
              <p className="text-[10px] text-white/70 font-semibold mt-0.5 leading-none">Mascot AI Assistant</p>
            </div>
            <button 
              onClick={() => setIsOpen(false)}
              className="text-white/80 hover:text-white p-1 rounded hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages list */}
          <div 
            style={{ backgroundColor: '#f8fafc' }}
            className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin"
          >
            {messages.map((msg) => (
              <div 
                key={msg.id} 
                className={cn(
                  "flex gap-2 max-w-[85%]",
                  msg.sender === 'user' ? "ml-auto flex-row-reverse" : "mr-auto"
                )}
              >
                {msg.sender === 'mayoori' && (
                  <div className="w-6 h-6 rounded-full overflow-hidden border border-[#215893]/10 bg-white flex items-center justify-center shrink-0">
                    <img src="./Mayoori-bot.png" alt="Mayoori" className="w-full h-full object-cover" />
                  </div>
                )}
                <div 
                  style={{
                    backgroundColor: msg.sender === 'user' ? '#215893' : '#ffffff',
                    color: msg.sender === 'user' ? '#ffffff' : '#334155',
                    borderColor: msg.sender === 'user' ? 'transparent' : '#e2e8f0'
                  }}
                  className={cn(
                    "p-3 rounded-2xl text-xs border shadow-sm flex flex-col",
                    msg.sender === 'user' ? "rounded-tr-none" : "rounded-tl-none"
                  )}
                >
                  <div className="text-left select-text">
                    {formatText(msg.text)}
                  </div>

                  {/* Render Options under Mayoori messages if present */}
                  {msg.options && msg.options.length > 0 && (
                    <div className="flex flex-col gap-1.5 mt-2.5 pt-2 border-t border-slate-150">
                      {msg.options.map((opt, idx) => (
                        <button
                          key={idx}
                          onClick={() => opt.action()}
                          style={{ backgroundColor: '#215893' }}
                          className="px-3 py-2 text-white text-[10px] font-bold rounded-lg hover:bg-[#1a4675] shadow-sm hover:scale-[1.01] active:scale-95 transition-all text-left w-full cursor-pointer"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <span 
                    style={{ color: msg.sender === 'user' ? 'rgba(255,255,255,0.6)' : '#94a3b8' }}
                    className="text-[8px] mt-1 block text-right font-mono self-end"
                  >
                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-2 max-w-[80%] mr-auto items-center">
                <div className="w-6 h-6 rounded-full overflow-hidden border border-[#215893]/10 bg-white flex items-center justify-center shrink-0">
                  <img src="./Mayoori-bot.png" alt="Mayoori" className="w-full h-full object-cover" />
                </div>
                <div 
                  style={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0' }}
                  className="border p-3 rounded-2xl rounded-tl-none shadow-sm text-xs text-slate-500"
                >
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Prompt Suggestion Chips */}
          <div 
            style={{ backgroundColor: '#f1f5f9', borderTopColor: '#e2e8f0' }}
            className="px-3 py-2 border-t overflow-x-auto whitespace-nowrap flex gap-2 no-scrollbar shrink-0"
          >
            {SUGGESTIONS.map((sug, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(sug.text)}
                style={{ 
                  backgroundColor: '#ffffff', 
                  color: '#215893', 
                  borderColor: '#cbd5e1' 
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] border rounded-full font-bold transition-all cursor-pointer shadow-sm hover:scale-[1.02]"
              >
                {sug.label} <ArrowRight className="w-2.5 h-2.5" />
              </button>
            ))}
          </div>

          {/* Form Input Box */}
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(input);
            }}
            style={{ backgroundColor: '#ffffff', borderTopColor: '#e2e8f0' }}
            className="p-3 border-t flex gap-2 items-center shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Mayoori about tasks, attendance..."
              className="flex-1 px-3 py-2 rounded-xl text-xs outline-none text-slate-800 font-semibold border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#215893] mayoori-input"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              style={{ backgroundColor: '#215893' }}
              className="p-2 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl transition-all cursor-pointer flex-shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
