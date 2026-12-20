// Textos de configuração da planilha "Cartão C6" (sincronização nos dois sentidos).
// Tudo é montado com a chave secreta da viagem, que só existe no Firebase (não no código).

export function regras(k, emails) {
  return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // app: só os e-mails autorizados, com login Google
    match /{document=**} {
      allow read, write: if request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.email in [${emails.map(e => `'${e}'`).join(', ')}];
    }
    // espelho antigo (só leitura)
    match /pub/{key} {
      allow read: if key == '${k}';
    }
    // gastos e entradas: endereço secreto usado pela planilha (ler e gravar)
    match /trips/{key}/{document=**} {
      allow read, write: if key == '${k}';
    }
  }
}`;
}

/* ---------- Power Query ---------- */
const mBase = (projeto, k) => `    Base = "https://firestore.googleapis.com/v1/projects/${projeto}/databases/(default)/documents/trips/${k}/",
    Ler = (col) => let r = Json.Document(Web.Contents(Base & col & "?pageSize=1000")) in if Record.HasFields(r, "documents") then r[documents] else {},
    V = (f, k) => let v = Record.FieldOrDefault(f, k, null) in
        if v = null then null
        else if Record.HasFields(v, "stringValue") then v[stringValue]
        else if Record.HasFields(v, "doubleValue") then v[doubleValue]
        else if Record.HasFields(v, "integerValue") then Number.From(v[integerValue])
        else if Record.HasFields(v, "mapValue") then Record.FieldOrDefault(v[mapValue], "fields", [])
        else null,
    IdDe = (d) => List.Last(Text.Split(d[name], "/")),`;

const mGastos = (projeto, k, pessoa, colunas, tipos) => `let
${mBase(projeto, k)}
    Ent = List.Transform(Ler("recargas"), each let f = [fields] in [P = V(f, "pessoa") ?? "Thiago", T = V(f, "tipo") ?? "Cartão", E = V(f, "eur") ?? 0, B = V(f, "brl") ?? 0]),
    Medio = (tipo) => let L = List.Select(Ent, each [P] = "${pessoa}" and [T] = tipo), E = List.Sum(List.Transform(L, each [E])), B = List.Sum(List.Transform(L, each [B])) in if E = null or E = 0 then 0 else B / E,
    MCartao = Medio("Cartão"), MDin = if Medio("Dinheiro") = 0 then MCartao else Medio("Dinheiro"),
    Parte = (f) => let q = V(f, "quem") ?? "Thiago", tot = V(f, "valor") ?? 0, s = V(f, "split") in
        if q = "${pessoa}" then tot else if q <> "Dividido" then 0
        else if s = null then tot / 2
        else if V(s, "modo") = "val" then (V(s, "${pessoa}") ?? 0)
        else tot * (V(s, "${pessoa}") ?? 0) / 100,
    Linhas = List.Transform(Ler("gastos"), each let f = [fields], pv = Parte(f), din = Text.Contains(Text.Lower(V(f, "meio") ?? ""), "dinheiro"), t = V(f, "cat") ?? "Outros", q = V(f, "quem") ?? "Thiago" in [
        #"Descrição" = V(f, "desc"),
        Valor = Number.Round(pv, 2),
        #"Valor 2" = Number.Round(pv * (if din then MDin else MCartao), 2),
        Tipo = if t = "Comida" then "Alimentação" else if t = "Passeios" then "Turismo" else t,
        Dia = try Date.FromText(V(f, "data")) otherwise null,
        Pagamento = if din then "Dinheiro" else "Cartão",
        Obs = if q = "Dividido" then "dividido · total € " & Number.ToText(V(f, "valor") ?? 0, "N2", "pt-BR") else null,
        ID = IdDe(_),
        ts = V(f, "ts") ?? 0,
        Minha = pv]),
    Minhas = List.Select(Linhas, each [Minha] <> 0),
    Tabela = Table.SelectColumns(Table.FromRecords(Minhas), {${[...colunas, 'ts'].map(c => `"${c}"`).join(', ')}}, MissingField.UseNull),
    Ordem = Table.Sort(Tabela, {{"Dia", Order.Ascending}, {"ts", Order.Ascending}}),
    Final = Table.RemoveColumns(Ordem, {"ts"}),
    Tipos = Table.TransformColumnTypes(Final, {${tipos}}, "en-US")
in
    Tipos`;

export function consultas(projeto, k) {
  const tx = c => `{"${c}", type text}`, nm = c => `{"${c}", type number}`, dt = c => `{"${c}", type date}`;
  return {
    AppThiago: mGastos(projeto, k, 'Thiago', ['Descrição', 'Valor', 'Valor 2', 'Tipo', 'Dia', 'Pagamento', 'Obs', 'ID'],
      [tx('Descrição'), nm('Valor'), nm('Valor 2'), tx('Tipo'), dt('Dia'), tx('Pagamento'), tx('Obs'), tx('ID')].join(', ')),
    AppTais: mGastos(projeto, k, 'Tais', ['Descrição', 'Valor', 'Valor 2', 'Dia', 'Obs', 'ID'],
      [tx('Descrição'), nm('Valor'), nm('Valor 2'), dt('Dia'), tx('Obs'), tx('ID')].join(', ')),
    AppEntradas: `let
${mBase(projeto, k)}
    Linhas = List.Transform(Ler("recargas"), each let f = [fields] in [
        Pessoa = V(f, "pessoa") ?? "Thiago",
        Onde = V(f, "tipo") ?? "Cartão",
        Euros = V(f, "eur") ?? 0,
        Reais = V(f, "brl") ?? 0,
        Data = try Date.FromText(V(f, "data")) otherwise null,
        ID = IdDe(_)]),
    Tabela = Table.SelectColumns(Table.FromRecords(Linhas), {"Pessoa", "Onde", "Euros", "Reais", "Data", "ID"}, MissingField.UseNull),
    Ordem = Table.Sort(Tabela, {{"Data", Order.Ascending}}),
    Tipos = Table.TransformColumnTypes(Ordem, {{"Pessoa", type text}, {"Onde", type text}, {"Euros", type number}, {"Reais", type number}, {"Data", type date}, {"ID", type text}}, "en-US")
in
    Tipos`,
  };
}

/* ---------- Macro (VBA) ---------- */
export function macroEstaPastaDeTrabalho() {
  return `' Cole em: EstaPastaDeTrabalho (ThisWorkbook)
Private Sub Workbook_Open()
    Sincronia.AoAbrir
End Sub

Private Sub Workbook_BeforeSave(ByVal SaveAsUI As Boolean, Cancel As Boolean)
    Sincronia.AoSalvar
End Sub
`;
}

export function macroModulo(projeto, k) {
  return `' Módulo "Sincronia" — planilha Cartão C6 <-> app Europa 2027
' Ao salvar: envia para o app o que mudou nas tabelas AppThiago, AppTais e AppEntradas
' (linhas novas, alteradas e apagadas) e depois atualiza as tabelas com o que está no app.
' Ao abrir: atualiza as tabelas com o que está no app.
Option Explicit

Private Const BASE As String = "https://firestore.googleapis.com/v1/projects/${projeto}/databases/(default)/documents/trips/${k}/"
Private Const FOTO As String = "_sync"
Private emSync As Boolean
Private falhou As Boolean

Public Sub AoAbrir()
    On Error GoTo fim
    If Pendente() Then
        Enviar
        If falhou Then Exit Sub
    End If
    Atualizar
    GravarFoto
fim:
End Sub

Public Sub AoSalvar()
    If emSync Then Exit Sub
    emSync = True
    On Error GoTo fim
    Enviar
    If falhou Then
        MarcarPendente True
        MsgBox "Não consegui enviar as alterações para o app (sem internet?)." & vbLf & _
               "Elas ficaram guardadas na planilha e serão enviadas na próxima vez que você salvar ou abrir o arquivo.", vbExclamation, "Europa 2027"
    Else
        MarcarPendente False
        Atualizar
        GravarFoto
    End If
fim:
    emSync = False
End Sub

' Sincroniza agora (pode ligar a um botão)
Public Sub SincronizarAgora()
    AoSalvar
End Sub

' ---------- envio ----------
Private Sub Enviar()
    falhou = False
    Set apagados = Nothing
    Dim foto As Object: Set foto = LerFoto()
    Dim th As ListObject, ta As ListObject, en As ListObject
    Set th = Tabela("AppThiago"): Set ta = Tabela("AppTais"): Set en = Tabela("AppEntradas")
    If th Is Nothing Or ta Is Nothing Then Exit Sub

    Dim rowsTh As Object, rowsTa As Object
    Set rowsTh = Linhas(th, "Thiago"): Set rowsTa = Linhas(ta, "Tais")

    Dim ids As Object: Set ids = CreateObject("Scripting.Dictionary")
    Dim id As Variant
    For Each id In rowsTh.Keys: ids(id) = 1: Next
    For Each id In rowsTa.Keys: ids(id) = 1: Next

    ' novos e alterados
    For Each id In ids.Keys
        Dim temT As Boolean, temA As Boolean, mudou As Boolean
        temT = rowsTh.Exists(id): temA = rowsTa.Exists(id)
        mudou = (Left(id, 4) = "novo")
        If temT Then
            If Foto1(foto, "Thiago|" & id) <> rowsTh(id)("sig") Then mudou = True
        End If
        If temA Then
            If Foto1(foto, "Tais|" & id) <> rowsTa(id)("sig") Then mudou = True
        End If
        If mudou Then EnviarGasto CStr(id), rowsTh, rowsTa, temT, temA
    Next

    ' apagados
    Dim chave As Variant, partes() As String
    For Each chave In foto.Keys
        partes = Split(chave, "|")
        If partes(0) = "Thiago" Or partes(0) = "Tais" Then
            If Not ids.Exists(partes(1)) Then
                If Not ApagadoAntes(partes(1)) Then Http "DELETE", "gastos/" & partes(1), ""
            ElseIf partes(0) = "Thiago" And Not rowsTh.Exists(partes(1)) And rowsTa.Exists(partes(1)) Then
                SoDeUm partes(1), "Tais", rowsTa(partes(1))("valor")
            ElseIf partes(0) = "Tais" And Not rowsTa.Exists(partes(1)) And rowsTh.Exists(partes(1)) Then
                SoDeUm partes(1), "Thiago", rowsTh(partes(1))("valor")
            End If
        End If
    Next

    ' entradas
    If Not en Is Nothing Then EnviarEntradas en, foto
End Sub

Private apagados As Object

' lê a foto sem criar chave nova (o Dictionary cria ao ler uma chave que não existe)
Private Function Foto1(ByVal foto As Object, ByVal chave As String) As String
    If foto.Exists(chave) Then Foto1 = foto(chave) Else Foto1 = ""
End Function
Private Function ApagadoAntes(ByVal id As String) As Boolean
    If apagados Is Nothing Then Set apagados = CreateObject("Scripting.Dictionary")
    ApagadoAntes = apagados.Exists(id): apagados(id) = 1
End Function

Private Sub EnviarGasto(ByVal id As String, ByVal rowsTh As Object, ByVal rowsTa As Object, ByVal temT As Boolean, ByVal temA As Boolean)
    Dim r As Object, campos As String, mascara As String, novoId As String
    If temT Then Set r = rowsTh(id) Else Set r = rowsTa(id)
    campos = """desc"":" & S(r("desc")) & ",""data"":" & S(r("data"))
    mascara = "desc,data"
    If temT Then
        campos = campos & ",""cat"":" & S(rowsTh(id)("tipo")) & ",""meio"":" & S(rowsTh(id)("pag"))
        mascara = mascara & ",cat,meio"
    End If
    If temT And temA Then
        Dim vT As Double, vA As Double
        vT = rowsTh(id)("valor"): vA = rowsTa(id)("valor")
        campos = campos & ",""quem"":" & S("Dividido") & ",""valor"":" & N(vT + vA) & _
                 ",""split"":{""mapValue"":{""fields"":{""modo"":" & S("val") & ",""Thiago"":" & N(vT) & ",""Tais"":" & N(vA) & "}}}"
        mascara = mascara & ",quem,valor,split"
    ElseIf temT Then
        campos = campos & ",""quem"":" & S("Thiago") & ",""valor"":" & N(rowsTh(id)("valor"))
        mascara = mascara & ",quem,valor,split"
    Else
        campos = campos & ",""quem"":" & S("Tais") & ",""valor"":" & N(rowsTa(id)("valor"))
        mascara = mascara & ",quem,valor,split"
    End If
    If Left(id, 4) = "novo" Then
        novoId = "x" & Format(Now, "yymmddhhnnss") & Int(Rnd() * 9000 + 1000)
        If Not temT Then campos = campos & ",""cat"":" & S("Outros") & ",""meio"":" & S("Cartão")
        campos = campos & ",""ts"":{""integerValue"":""" & Agora() & """},""src"":" & S("excel")
        Http "PATCH", "gastos/" & novoId, "{""fields"":{" & campos & "}}"
    Else
        Http "PATCH", "gastos/" & id & "?" & Mascara(mascara), "{""fields"":{" & campos & "}}"
    End If
End Sub

' gasto dividido que foi apagado de uma das tabelas: fica só com a outra pessoa
Private Sub SoDeUm(ByVal id As String, ByVal pessoa As String, ByVal valor As Double)
    Http "PATCH", "gastos/" & id & "?" & Mascara("quem,valor,split"), "{""fields"":{""quem"":" & S(pessoa) & ",""valor"":" & N(valor) & "}}"
End Sub

Private Sub EnviarEntradas(ByVal en As ListObject, ByVal foto As Object)
    Dim i As Long, id As String, sig As String, vistos As Object, campos As String
    Set vistos = CreateObject("Scripting.Dictionary")
    For i = 1 To en.ListRows.Count
        id = Trim(CStr(Cel(en, i, "ID")))
        If Trim(CStr(Cel(en, i, "Euros"))) <> "" Then
            sig = Assinatura(en, i, Array("Pessoa", "Onde", "Euros", "Reais", "Data"))
            campos = """pessoa"":" & S(Cel(en, i, "Pessoa")) & ",""tipo"":" & S(Cel(en, i, "Onde")) & _
                     ",""eur"":" & N(Val2(Cel(en, i, "Euros"))) & ",""brl"":" & N(Val2(Cel(en, i, "Reais"))) & ",""data"":" & S(DataISO(Cel(en, i, "Data")))
            If id = "" Then
                Http "PATCH", "recargas/r" & Format(Now, "yymmddhhnnss") & i, "{""fields"":{" & campos & ",""ts"":{""integerValue"":""" & Agora() & """},""src"":" & S("excel") & "}}"
            Else
                vistos(id) = 1
                If Foto1(foto, "Entradas|" & id) <> sig Then Http "PATCH", "recargas/" & id & "?" & Mascara("pessoa,tipo,eur,brl,data"), "{""fields"":{" & campos & "}}"
            End If
        End If
    Next
    Dim chave As Variant, partes() As String
    For Each chave In foto.Keys
        partes = Split(chave, "|")
        If partes(0) = "Entradas" Then If Not vistos.Exists(partes(1)) Then Http "DELETE", "recargas/" & partes(1), ""
    Next
End Sub

' ---------- leitura das tabelas ----------
Private Function Linhas(ByVal lo As ListObject, ByVal pessoa As String) As Object
    Dim d As Object, i As Long, id As String, r As Object, cols As Variant
    Set d = CreateObject("Scripting.Dictionary")
    If pessoa = "Thiago" Then cols = Array("Descrição", "Valor", "Tipo", "Dia", "Pagamento") Else cols = Array("Descrição", "Valor", "Dia")
    For i = 1 To lo.ListRows.Count
        If Trim(CStr(Cel(lo, i, "Descrição"))) <> "" Or Trim(CStr(Cel(lo, i, "Valor"))) <> "" Then
            id = Trim(CStr(Cel(lo, i, "ID")))
            If id = "" Then id = "novo" & Left(pessoa, 2) & i
            Set r = CreateObject("Scripting.Dictionary")
            r("desc") = CStr(Cel(lo, i, "Descrição"))
            r("valor") = Val2(Cel(lo, i, "Valor"))
            r("data") = DataISO(Cel(lo, i, "Dia"))
            If pessoa = "Thiago" Then
                r("tipo") = IIf(Trim(CStr(Cel(lo, i, "Tipo"))) = "", "Outros", CStr(Cel(lo, i, "Tipo")))
                r("pag") = IIf(LCase(Trim(CStr(Cel(lo, i, "Pagamento")))) = "dinheiro", "Dinheiro", "Cartão")
            End If
            r("sig") = Assinatura(lo, i, cols)
            Set d(id) = r
        End If
    Next
    Set Linhas = d
End Function

Private Function Tabela(ByVal nome As String) As ListObject
    Dim ws As Worksheet, lo As ListObject
    For Each ws In ThisWorkbook.Worksheets
        For Each lo In ws.ListObjects
            If lo.Name = nome Then Set Tabela = lo: Exit Function
        Next
    Next
End Function

Private Function Cel(ByVal lo As ListObject, ByVal i As Long, ByVal coluna As String) As Variant
    On Error Resume Next
    Cel = lo.ListRows(i).Range.Cells(1, lo.ListColumns(coluna).Index).Value
    If IsError(Cel) Or IsEmpty(Cel) Then Cel = ""
End Function

Private Function Assinatura(ByVal lo As ListObject, ByVal i As Long, ByVal cols As Variant) As String
    Dim c As Variant, s As String, v As Variant
    For Each c In cols
        v = Cel(lo, i, CStr(c))
        If IsDate(v) And VarType(v) = vbDate Then v = Format(v, "yyyy-mm-dd")
        If IsNumeric(v) And VarType(v) <> vbString Then v = Trim(Str(Round(CDbl(v), 2)))
        s = s & CStr(v) & "¦"
    Next
    Assinatura = s
End Function

' ---------- foto do que veio do app (para achar mudanças) ----------
Private Sub GravarFoto()
    Dim ws As Worksheet, n As Long, i As Long, nome As Variant, lo As ListObject, cols As Variant, prefixo As String
    Set ws = Aba(FOTO)
    ws.Cells.ClearContents
    n = 2
    For Each nome In Array("AppThiago", "AppTais", "AppEntradas")
        Set lo = Tabela(CStr(nome))
        If Not lo Is Nothing Then
            Select Case nome
                Case "AppThiago": cols = Array("Descrição", "Valor", "Tipo", "Dia", "Pagamento"): prefixo = "Thiago"
                Case "AppTais": cols = Array("Descrição", "Valor", "Dia"): prefixo = "Tais"
                Case Else: cols = Array("Pessoa", "Onde", "Euros", "Reais", "Data"): prefixo = "Entradas"
            End Select
            For i = 1 To lo.ListRows.Count
                If Trim(CStr(Cel(lo, i, "ID"))) <> "" Then
                    ws.Cells(n, 1).Value = prefixo & "|" & Trim(CStr(Cel(lo, i, "ID")))
                    ws.Cells(n, 2).Value = "'" & Assinatura(lo, i, cols)
                    n = n + 1
                End If
            Next
        End If
    Next
End Sub

Private Function LerFoto() As Object
    Dim d As Object, ws As Worksheet, n As Long
    Set d = CreateObject("Scripting.Dictionary")
    Set ws = Aba(FOTO)
    n = 2
    Do While ws.Cells(n, 1).Value <> ""
        d(CStr(ws.Cells(n, 1).Value)) = CStr(ws.Cells(n, 2).Value)
        n = n + 1
    Loop
    Set LerFoto = d
End Function

Private Function Pendente() As Boolean
    Pendente = (Aba(FOTO).Range("D1").Value = "PENDENTE")
End Function

Private Sub MarcarPendente(ByVal sim As Boolean)
    Aba(FOTO).Range("D1").Value = IIf(sim, "PENDENTE", "")
End Sub

Private Function Aba(ByVal nome As String) As Worksheet
    On Error Resume Next
    Set Aba = ThisWorkbook.Worksheets(nome)
    On Error GoTo 0
    If Aba Is Nothing Then
        Set Aba = ThisWorkbook.Worksheets.Add(After:=ThisWorkbook.Worksheets(ThisWorkbook.Worksheets.Count))
        Aba.Name = nome
        Aba.Visible = xlSheetVeryHidden
    End If
End Function

' ---------- atualização (app -> planilha) ----------
Private Sub Atualizar()
    Dim c As WorkbookConnection
    On Error Resume Next
    For Each c In ThisWorkbook.Connections
        c.OLEDBConnection.BackgroundQuery = False
    Next
    On Error GoTo 0
    ThisWorkbook.RefreshAll
    Application.CalculateUntilAsyncQueriesDone
End Sub

' ---------- HTTP e JSON ----------
Private Sub Http(ByVal metodo As String, ByVal caminho As String, ByVal corpo As String)
    If falhou Then Exit Sub
    On Error GoTo erro
    Dim x As Object
    Set x = CreateObject("MSXML2.ServerXMLHTTP.6.0")
    x.Open metodo, BASE & caminho, False
    x.setRequestHeader "Content-Type", "application/json; charset=utf-8"
    If corpo = "" Then x.send Else x.send corpo
    If x.Status < 200 Or x.Status >= 300 Then
        If Not (metodo = "DELETE" And x.Status = 404) Then falhou = True
    End If
    Exit Sub
erro:
    falhou = True
End Sub

Private Function Mascara(ByVal campos As String) As String
    Dim c As Variant, s As String
    For Each c In Split(campos, ",")
        s = s & IIf(s = "", "", "&") & "updateMask.fieldPaths=" & c
    Next
    Mascara = s
End Function

Private Function S(ByVal v As Variant) As String
    Dim t As String, i As Long, ch As String, out As String
    t = CStr(v)
    For i = 1 To Len(t)
        ch = Mid(t, i, 1)
        Select Case AscW(ch)
            Case 34: out = out & "\\"""
            Case 92: out = out & "\\\\"
            Case 0 To 31: out = out & " "
            Case Is > 127, Is < 0: out = out & "\\u" & Right("0000" & Hex(AscW(ch) And &HFFFF&), 4)
            Case Else: out = out & ch
        End Select
    Next
    S = "{""stringValue"":""" & out & """}"
End Function

Private Function N(ByVal v As Double) As String
    N = "{""doubleValue"":" & Trim(Str(Round(v, 2))) & "}"
End Function

Private Function Val2(ByVal v As Variant) As Double
    If IsNumeric(v) And CStr(v) <> "" Then Val2 = CDbl(v) Else Val2 = 0
End Function

Private Function DataISO(ByVal v As Variant) As String
    If IsDate(v) Then DataISO = Format(CDate(v), "yyyy-mm-dd") Else DataISO = Format(Date, "yyyy-mm-dd")
End Function

Private Function Agora() As String
    Agora = Format(CDec((Now - DateSerial(1970, 1, 1)) * 86400000), "0")
End Function
`;
}
