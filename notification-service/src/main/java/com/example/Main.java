package com.example;

//Чтобы запустить код, нажмите <shortcut actionId="Run"/> или
// щёлкните по значку <icon src="AllIcons.Actions.Execute"/> в полосе слева.
public class Main {
    public static void main(String[] args) {
        //Нажмите <shortcut actionId="ShowIntentionActions"/> при выделенном тексте,
        // чтобы увидеть предложения IntelliJ IDEA по исправлению.
        System.out.printf("Hello and welcome!");

        for (int i = 1; i <= 5; i++) {
            //Нажмите <shortcut actionId="Debug"/> для запуска отладки. Мы установили одну точку останова <icon src="AllIcons.Debugger.Db_set_breakpoint"/>,
            // но вы всегда можете добавить ещё, нажав <shortcut actionId="ToggleLineBreakpoint"/>.
            System.out.println("i = " + i);
        }
    }
}