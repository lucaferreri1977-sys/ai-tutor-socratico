'use client';

import React, { useState } from 'react';
import { SubjectId, MIDDLE_SCHOOL_DEFAULT_SUBJECTS, getSubjectMeta, StudentId, ChatSessionSummary, QuizTestRecord } from '@/lib/types';
import { Plus, MessageSquare, Award, ChevronRight, Clock } from 'lucide-react';
import { formatDateTime } from '@/lib/date-utils';

interface SubjectRoomsSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  currentSubject: SubjectId | null;
  onSelectSubject: (subject: SubjectId) => void;
  sessions: ChatSessionSummary[];
  currentSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onOpenQuiz: () => void;
  onOpenTestHistory: () => void;
  onSelectQuizDetail?: (quiz: QuizTestRecord) => void;
  currentStudent: StudentId;
  allowedSubjects?: SubjectId[];
  quizzes?: QuizTestRecord[];
}

export function SubjectRoomsSidebar({
  isOpen,
  onClose,
  currentSubject,
  onSelectSubject,
  sessions,
  currentSessionId,
  onSelectSession,
  onNewSession,
  onOpenQuiz,
  onOpenTestHistory,
  onSelectQuizDetail,
  currentStudent,
  allowedSubjects,
  quizzes = [],
}: SubjectRoomsSidebarProps) {
  const [activeTab, setActiveTab] = useState<'chats' | 'quizzes'>('chats');

  const activeSubjectIds =
    Array.isArray(allowedSubjects) && allowedSubjects.length > 0
      ? allowedSubjects
      : MIDDLE_SCHOOL_DEFAULT_SUBJECTS;
  const subjectList = activeSubjectIds.map((id) => getSubjectMeta(id));

  // Strict filtering: chat and quiz history are visible EXCLUSIVELY when currentSubject is selected
  const visibleSessions = currentSubject
    ? sessions.filter((s) => s.subject === currentSubject)
    : [];

  // Filter quizzes strictly for current student and current subject
  const studentQuizzes = quizzes.filter((q) => q.studentId === currentStudent);
  const visibleQuizzes = currentSubject
    ? studentQuizzes.filter((q) => q.subject === currentSubject)
    : [];

  const currentSubjectMeta = currentSubject ? getSubjectMeta(currentSubject) : null;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs md:hidden animate-in fade-in duration-200"
        />
      )}

      {/* Sidebar Panel */}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-50 flex flex-col w-72 sm:w-80 bg-slate-50 dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:-ml-72 sm:md:-ml-80'
        }`}
      >
        {/* Scrollable Navigation */}
        <div className="flex-1 overflow-y-auto p-3 pt-4 space-y-4">
          {/* SECTION 1: STANZE DELLE MATERIE */}
          <div className="space-y-0.5">
              {subjectList.map((subj) => {
                const isSelected = currentSubject === subj.id;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => {
                      onSelectSubject(subj.id);
                      if (window.innerWidth < 768) onClose();
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-base select-none">{subj.emoji}</span>
                      <span className="truncate">{subj.name}</span>
                    </div>

                    {isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse flex-shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

          {/* SECTION 2: ATTIVITÀ (Visibile SOLO quando una materia è selezionata) */}
          <div className="space-y-3 pt-3 border-t border-slate-200/70 dark:border-slate-800/70">
            {!currentSubject || !currentSubjectMeta ? (
              <div className="py-6 px-3 text-center rounded-2xl bg-white/60 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-800 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center mx-auto text-lg select-none">
                  📚
                </div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Nessuna materia selezionata
                </p>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Seleziona una materia in alto per accedere allo storico delle chat e delle verifiche.
                </p>
              </div>
            ) : (
              <>
                {/* Tab Switcher con spaziatura e bordi ariosi */}
                <div className="flex items-center p-1.5 gap-2 bg-slate-200/70 dark:bg-slate-800/90 rounded-2xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setActiveTab('chats')}
                    className={`flex-1 py-2 px-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      activeTab === 'chats'
                        ? 'bg-white dark:bg-slate-700/90 text-slate-900 dark:text-slate-100 shadow-xs font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/50 dark:hover:bg-slate-700/50'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Chat</span>
                    {visibleSessions.length > 0 && (
                      <span className="text-[10px] opacity-75">({visibleSessions.length})</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('quizzes')}
                    className={`flex-1 py-2 px-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      activeTab === 'quizzes'
                        ? 'bg-white dark:bg-slate-700/90 text-slate-900 dark:text-slate-100 shadow-xs font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/50 dark:hover:bg-slate-700/50'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5 text-amber-500" />
                    <span>Verifiche</span>
                    {visibleQuizzes.length > 0 && (
                      <span className="text-[10px] opacity-75">({visibleQuizzes.length})</span>
                    )}
                  </button>
                </div>

                {/* TAB CONTENT: CHATS */}
                {activeTab === 'chats' && (
                  <div className="space-y-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onNewSession();
                        if (window.innerWidth < 768) onClose();
                      }}
                      className="w-full py-2.5 px-3.5 rounded-xl bg-white dark:bg-slate-800/80 hover:bg-sky-50 dark:hover:bg-slate-700/80 text-sky-700 dark:text-sky-300 font-semibold text-xs flex items-center justify-center gap-2 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs transition-colors cursor-pointer mb-2.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Nuova chat in {currentSubjectMeta.name.split(' ')[0]}</span>
                    </button>

                    {visibleSessions.length === 0 ? (
                      <div className="text-center py-6 px-3">
                        <p className="text-xs text-slate-400">
                          Nessuna conversazione ancora salvata in {currentSubjectMeta.name}.
                        </p>
                      </div>
                    ) : (
                      visibleSessions.slice(0, 15).map((sess) => {
                        const isSelected = sess.id === currentSessionId;
                        const timeFormatted = formatDateTime(sess.updatedAt || sess.createdAt);
                        return (
                          <div
                            key={sess.id}
                            onClick={() => {
                              onSelectSession(sess.id);
                              if (window.innerWidth < 768) onClose();
                            }}
                            className={`flex items-start gap-2.5 px-3 py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-sky-100 dark:bg-sky-950/80 text-sky-900 dark:text-sky-100 font-medium'
                                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <span className="truncate block font-medium">{sess.title}</span>
                              {timeFormatted && (
                                <div className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                                  <Clock className="w-2.5 h-2.5 flex-shrink-0" />
                                  <span className="truncate">{timeFormatted}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {/* TAB CONTENT: QUIZZES (STORICO TEST) */}
                {activeTab === 'quizzes' && (
                  <div className="space-y-1.5 pt-1">
                    {/* Pulsante: Avvia verifica nella materia attiva */}
                    <button
                      type="button"
                      onClick={() => {
                        onOpenQuiz();
                        if (window.innerWidth < 768) onClose();
                      }}
                      className="w-full py-2.5 px-3.5 rounded-xl bg-white dark:bg-slate-800/80 hover:bg-sky-50 dark:hover:bg-slate-700/80 text-sky-700 dark:text-sky-300 font-semibold text-xs flex items-center justify-center gap-1.5 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs transition-all cursor-pointer mb-2.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Avvia verifica in {currentSubjectMeta.name.split(' ')[0]}</span>
                    </button>

                    {visibleQuizzes.length === 0 ? (
                      <div className="text-center py-6 px-3">
                        <p className="text-xs text-slate-400">
                          Nessun test ancora svolto in {currentSubjectMeta.name}.
                        </p>
                      </div>
                    ) : (
                      visibleQuizzes.slice(0, 15).map((quiz) => {
                        const timeFormatted = formatDateTime(quiz.completedAt);
                        return (
                          <div
                            key={quiz.id}
                            onClick={() => {
                              if (onSelectQuizDetail) {
                                onSelectQuizDetail(quiz);
                              } else {
                                onOpenTestHistory();
                              }
                              if (window.innerWidth < 768) onClose();
                            }}
                            className="p-2.5 rounded-xl bg-white dark:bg-slate-800/80 hover:bg-sky-50 dark:hover:bg-slate-700/80 border border-slate-200/70 dark:border-slate-800 transition-all cursor-pointer flex items-center justify-between gap-2 group"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                <span className="text-xs">{getSubjectMeta(quiz.subject).emoji}</span>
                                <span className="truncate">{quiz.topic}</span>
                              </div>
                              {timeFormatted && (
                                <div className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                                  <Clock className="w-2.5 h-2.5 flex-shrink-0" />
                                  <span className="truncate">{timeFormatted}</span>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 flex-shrink-0">
                              <span
                                className={`px-2 py-0.5 rounded-lg text-xs font-bold ${
                                  quiz.grade >= 8
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                    : quiz.grade >= 6
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                }`}
                              >
                                {quiz.grade}/10
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600" />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
