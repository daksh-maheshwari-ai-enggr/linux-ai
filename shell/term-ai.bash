# Source from interactive Bash. The CLI prints a draft, and only Readline edits the buffer.
[[ $- == *i* ]] || return 0
_term_ai_widget() {
    local request command prefix
    printf '\nAI> ' >/dev/tty
    IFS= read -r request </dev/tty || return
    [[ -n $request ]] || return
    command=$(printf '%s' "$request" | term-ai draft) || return
    [[ -n $command ]] || return
    READLINE_LINE=$command
    prefix=${command%%PORT*}
    READLINE_POINT=${#prefix}
}

_term_ai_bind() {
    local key=${TERM_AI_KEY:-'\C-xy'} bindings
    bindings=$(bind -p; bind -s; bind -X)
    if [[ $bindings == *"\"$key\": \"_term_ai_widget\""* ]]; then return; fi
    if [[ $bindings == *"\"$key\":"* ]]; then
        printf 'term-ai shortcut %s already bound. Set TERM_AI_KEY and source again.\n' "$key" >&2
        return 1
    fi
    bind -x "\"$key\":_term_ai_widget"
}
_term_ai_bind
