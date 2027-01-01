/**
 * Page text helpers: the narration and dialogue shown under a comic page, and a flat index of every page
 * (used by the Adventure Log and Search pages).
 */
import { chapters } from '../content.js';
import { getPageTitle } from './pageUtils';

export interface PageEntry {
  chapterId: number;
  bookId: number;
  chapterInBook: number;
  chapterTitle: string;
  page: number;
  title: string;
  text: string;
  href: string;
}

export function getNarrationContent(ch: any, p: number): { hasNarration: boolean; narration: string } {
  // Special content for Bard's Quest first page
  if (ch.id === 1) {
    if (p === 1) return {
      hasNarration: true,
      narration: `A young man stands in his bedroom. It just so happens that today, the 13th of April, 2026, is this young man's birthday. Though it was thirteen years ago he was given life, it is only today he will be given a name!\n\nWhat will the name of this young man be?`
    };
    if (p === 2) return {
      hasNarration: true,
      narration: `Huh, well that was strange, looks like for some reason you can't enter a name. In fact, where did he go in general?`
    };
    if (p === 3) return {
      hasNarration: false,
      narration: ''
    };
    if (p === 4) return {
      hasNarration: true,
      narration: `Hey there he is, wait a minute, something isn't right...`
    };
    if (p === 5) return {
      hasNarration: true,
      narration: 'Except there it goes again, man the story just started and its already broken? What an awaful story. You should demand a refund!'
    };
    if (p === 6) return {
      hasNarration: true,
      narration: 'Look its back again, but at what point are you at is anyones guess.'
    };
    if (p === 7) return {
      hasNarration: true,
      narration: 'Lame, its gone again. Lets just try again with someone else, as it seems focusing on that guy just keeps breaking the story.'
    };
    if (p === 8) return {
      hasNarration: true,
      narration: "Oh, looks like we're back! And whoever this is looks way better then that last guy!\n\n But wait, this isn't right, did we miss something?\n\nIt looks like we've moved very far foward in the story now. Oh well, not like anyone likes the start of these advetures anyways, I hear they tend to be real boring."
    };

    if (p === 9) return {
      hasNarration: true,
      narration: "This is Opal. Hopefully she doesn't break the game like the other guy did. Would you like to play as her? Thats a joke, you are not getting a choice, not yet anyhow."
    };

    if (p === 10) return {
      hasNarration: true,
      narration: "Your name is Opal, you are the Hero of Space, a lot has happened and your journey is nearly over. Your team of 4 who all found themselves awakened on the Moon of Prospit, are almost ready to face the final boss of your game session, the Black King. \n You are near the end of listening to the caviots of how to defeat him and listening in on how the other team from the Moon of Derse must defeat the Black Queen."
    };
    if (p === 11) return {
      hasNarration: false, narration: ""
    };
    if (p === 12) return {
      hasNarration: true,
      narration: "Your team used to be covered in golden pijamas just like how the derse team are all wearing purple pijamas, but now your team all wears their own special costums to represent the heros you all are respectively. \n Your probably wondering who all of these characters are lets go figure out."
    };
    if (p === 13) return {
      hasNarration: false, narration: ""
    };
    if (p === 14) return {
      hasNarration: true,
      narration: "Why? Why would you swap to him again? He keeps breaking the story. Please stop, get some help. Fine I guess we should move onto someone else again and hope you didn't miss all of the action."
    };
    if (p === 15) return {
      hasNarration: true,
      narration: "Good you didn't miss this part, its one of my favorites of this story."
    };
    if (p === 16) return {
      hasNarration: false,
      narration: ""
    };
    if (p === 17) return {
      hasNarration: false,
      narration: ""
    };
    
    if (p === 18) return {
      hasNarration: false,
      narration: ""
    };
    if (p === 19) return {
      hasNarration: false,
      narration: ""
    };
  }
  
  // Add more special narration cases here as needed
  // if (ch.id === 1 && p === 3) { ... }
  
  // Default: no narration
  return {
    hasNarration: false,
    narration: ''
  };
}

export function getDialogueContent(ch: any, p: number): { 
  showDialog: boolean; 
  dialogueLines: Array<{ person: string; handle: string; message: string }> 
} {
  // Special cases where dialogue should be hidden
   if (ch.id === 1) {
    if (p === 10) return {showDialog: true,
      dialogueLines: [
      { person: 'austine', handle: 'Austine', message: 'text' },
      { person: 'austine', handle: 'Austine', message: 'text2' }
    ]};
    if (p === 14) return {showDialog: true,
      dialogueLines: [
      { person: 'alexis', handle: 'Alexis', message: 'text' },
      { person: 'alexis', handle: 'Alexis', message: 'text2' }
    ]};
    if (p === 15) return {showDialog: true,
      dialogueLines: [
      { person: 'alexis', handle: 'Alexis', message: 'text' },
      { person: 'alexis', handle: 'Alexis', message: 'text2' }
    ]};
    if (p === 16) return {showDialog: true,
      dialogueLines: [
      { person: 'austine', handle: 'Austine', message: 'text' },
      { person: 'austine', handle: 'Austine', message: 'text2' }
    ]};
    if (p === 17) return {showDialog: true,
      dialogueLines: [
      { person: 'austine', handle: 'Austine', message: 'text' },
      { person: 'austine', handle: 'Austine', message: 'text2' }
    ]};

  }
  
  // Add specific dialogue content for different pages here
  // For now, using placeholder content
  return {
    showDialog: false,
    dialogueLines: []
  };
}

/**
 * Every page of every chapter in reading order (chapter id, then page number).
 * `text` is the narration plus any dialogue lines, joined with blank lines.
 */
export function allPages(): PageEntry[] {
  const entries: PageEntry[] = [];
  const ordered = [...chapters].sort((a: any, b: any) => a.id - b.id);
  for (const chapter of ordered) {
    for (let page = 1; page <= chapter.totalPages; page++) {
      const narration = getNarrationContent(chapter, page);
      const dialogue = getDialogueContent(chapter, page);
      const parts: string[] = [];
      if (narration.hasNarration && narration.narration) parts.push(narration.narration);
      if (dialogue.showDialog) {
        for (const line of dialogue.dialogueLines) parts.push(line.message);
      }
      entries.push({
        chapterId: chapter.id,
        bookId: chapter.bookId,
        chapterInBook: chapter.chapterInBook,
        chapterTitle: chapter.title,
        page,
        title: getPageTitle(chapter, page),
        text: parts.join('\n\n'),
        href: `/read/${chapter.id}/${page}/`,
      });
    }
  }
  return entries;
}
