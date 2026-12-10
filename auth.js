/* =====================================================
   FinAuth - cliente das APIs de auth/familias/convites
   ===================================================== */
(function (global) {
    'use strict';

    async function api(path, opts) {
        const o = opts || {};
        const init = {
            method: o.method || 'GET',
            credentials: 'include',
            headers: { 'Accept': 'application/json' }
        };
        if (o.body !== undefined) {
            init.headers['Content-Type'] = 'application/json';
            init.body = JSON.stringify(o.body);
        }
        let res;
        try {
            res = await fetch(path, init);
        } catch (e) {
            throw new ApiError('offline', 'Sem conexao com o servidor.', 0);
        }
        const text = await res.text();
        let data = null;
        try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
        if (!res.ok) {
            throw new ApiError(data && data.error || 'http_error', humanize(data && data.error) || res.statusText, res.status, data);
        }
        return data;
    }

    function humanize(code) {
        const m = {
            email_invalido: 'Email invalido.',
            senha_min_6_caracteres: 'A senha precisa ter pelo menos 6 caracteres.',
            email_ja_cadastrado: 'Esse email ja tem cadastro. Use a opcao Entrar.',
            credenciais_invalidas: 'Email ou senha incorretos.',
            auth_required: 'Voce precisa estar logado.',
            sem_acesso_a_familia: 'Voce nao faz parte dessa familia.',
            permissao_insuficiente: 'Voce nao tem permissao para isso.',
            usuario_ja_eh_membro: 'Esse email ja faz parte da familia.',
            convite_ja_pendente: 'Ja existe um convite pendente para esse email.',
            email_difere_do_convite: 'Faca login com o mesmo email que recebeu o convite.',
            usuario_ja_tem_senha_use_login: 'Voce ja tem cadastro. Faca login.',
            convite_invalido: 'Convite invalido.',
            convite_expirado: 'Convite expirado.',
            convite_revogado: 'Convite revogado.',
            convite_aceito: 'Convite ja aceito.',
            token_invalido: 'Link invalido.',
            token_expirado: 'Link expirado.',
            token_ja_usado: 'Link ja foi usado.',
            offline: 'Sem conexao com a internet.',
            owner_nao_pode_sair: 'O dono nao pode sair da familia.',
            membro_ja_vinculado: 'Esse perfil ja pertence a outro usuario.',
            membro_nao_encontrado: 'Perfil nao encontrado.',
            nao_pode_remover_owner: 'Nao da para remover o dono da familia.',
            nome_obrigatorio: 'Informe o nome da familia.',
            familia_com_lancamentos: 'Nao e possivel excluir: a familia tem despesas ou receitas vinculadas.'
        };
        return code ? (m[code] || code) : null;
    }

    class ApiError extends Error {
        constructor(code, message, status, data) {
            super(message);
            this.code = code;
            this.status = status;
            this.data = data;
        }
    }

    const FinAuth = {
        ApiError,
        humanize,
        async me()                   { return api('/api/auth/me'); },
        async login(email, password) { return api('/api/auth/login', { method: 'POST', body: { email, password } }); },
        async signup(email, password, displayName) {
            return api('/api/auth/signup', { method: 'POST', body: { email, password, displayName } });
        },
        async logout()               { return api('/api/auth/logout', { method: 'POST', body: {} }); },
        async requestMagic(email)    { return api('/api/auth/magic-link', { method: 'POST', body: { email } }); },
        async verifyMagic(token)     { return api('/api/auth/magic-verify', { method: 'POST', body: { token } }); },

        // familias
        async listFamilies()         { return api('/api/families'); },
        async createFamily(name)     { return api('/api/families', { method: 'POST', body: { name } }); },
        async familyMembers(familyId){ return api(`/api/families/manage?familyId=${encodeURIComponent(familyId)}&op=members`); },
        async invite(familyId, email, role, memberId) {
            return api(`/api/families/manage?familyId=${encodeURIComponent(familyId)}&op=invite`,
                { method: 'POST', body: { email, role, memberId } });
        },
        async linkMember(familyId, memberId) {
            return api(`/api/families/manage?familyId=${encodeURIComponent(familyId)}&op=link-member`,
                { method: 'POST', body: { memberId: memberId || null } });
        },
        async revokeInvite(familyId, inviteId) {
            return api(`/api/families/manage?familyId=${encodeURIComponent(familyId)}&op=revoke`,
                { method: 'POST', body: { inviteId } });
        },
        async removeMember(familyId, userId) {
            return api(`/api/families/manage?familyId=${encodeURIComponent(familyId)}&op=remove`,
                { method: 'POST', body: { userId } });
        },
        async leaveFamily(familyId) {
            return api(`/api/families/manage?familyId=${encodeURIComponent(familyId)}&op=leave`,
                { method: 'POST', body: {} });
        },
        async renameFamily(familyId, name) {
            return api(`/api/families/manage?familyId=${encodeURIComponent(familyId)}&op=rename`,
                { method: 'POST', body: { name } });
        },
        async deleteFamily(familyId) {
            return api(`/api/families/manage?familyId=${encodeURIComponent(familyId)}&op=delete`,
                { method: 'POST', body: {} });
        },

        // convites (recebidos)
        async previewInvite(token)   { return api(`/api/invites/handle?token=${encodeURIComponent(token)}`); },
        async acceptInvite(token)    {
            return api(`/api/invites/handle?token=${encodeURIComponent(token)}&op=accept`,
                { method: 'POST', body: {} });
        },
        async signupViaInvite(token, password, displayName) {
            return api(`/api/invites/handle?token=${encodeURIComponent(token)}&op=signup`,
                { method: 'POST', body: { password, displayName } });
        },
        async magicViaInvite(token)  {
            return api(`/api/invites/handle?token=${encodeURIComponent(token)}&op=magic`,
                { method: 'POST', body: {} });
        }
    };

    global.FinAuth = FinAuth;
})(window);
